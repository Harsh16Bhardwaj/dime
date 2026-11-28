import { randomUUID } from "node:crypto";
import type { WebSocket } from "ws";
import type { Store } from "./store";
export const realtimeNamespace = () =>
  process.env.DIME_REALTIME_NAMESPACE ?? "production";
interface Connection {
  user: string;
  id: string;
  ws: WebSocket;
  heartbeat: number;
  fast: boolean;
  input?: Record<string, unknown>;
}
/** Each Vercel instance owns only its sockets. Durable mailboxes bridge instances to the match worker. */
export class CloudGateway {
  readonly clients = new Map<string, WebSocket>();
  private connections = new Map<string, Connection>();
  private timer: ReturnType<typeof setInterval> | undefined;
  private busy = false;
  private polledAt = 0;
  readonly namespace = realtimeNamespace();
  constructor(readonly store: Store) {}
  async active(id: string) {
    return this.store.one(
      "SELECT room_id FROM dime.rt_presence WHERE namespace=? AND user_id=? AND room_id IS NOT NULL AND heartbeat>?",
      this.namespace,
      id,
      Date.now() - 10000,
    );
  }
  async online(id: string) {
    return !!(await this.store.one(
      "SELECT 1 FROM dime.rt_presence WHERE namespace=? AND user_id=? AND heartbeat>?",
      this.namespace,
      id,
      Date.now() - 6000,
    ));
  }
  async attach(user: string, ws: WebSocket) {
    this.clients.get(user)?.close(4001, "Signed in elsewhere");
    const c: Connection = {
      user,
      id: randomUUID(),
      ws,
      heartbeat: 0,
      fast: false,
    };
    this.connections.set(user, c);
    this.clients.set(user, ws);
    await this.store.run(
      "INSERT INTO dime.rt_presence(namespace,user_id,connection_id,heartbeat) VALUES(?,?,?,?) ON CONFLICT(namespace,user_id) DO UPDATE SET connection_id=excluded.connection_id,heartbeat=excluded.heartbeat",
      this.namespace,
      user,
      c.id,
      Date.now(),
    );
    if (!this.timer) this.timer = setInterval(() => void this.poll(), 40);
    void this.poll();
  }
  async detach(user: string, ws: WebSocket) {
    const c = this.connections.get(user);
    if (!c || c.ws !== ws) return;
    this.connections.delete(user);
    this.clients.delete(user);
    await this.store.run(
      "DELETE FROM dime.rt_presence WHERE namespace=? AND user_id=? AND connection_id=?",
      this.namespace,
      user,
      c.id,
    );
    if (!this.connections.size && this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }
  async command(user: string, data: Record<string, unknown>) {
    const c = this.connections.get(user);
    if (!c) throw Error("Reconnect to continue.");
    c.fast = true;
    if (data.type === "input") {
      c.input = data;
      return;
    }
    const host = await this.store.one(
      "SELECT 1 FROM dime.rt_host WHERE namespace=? AND heartbeat>?",
      this.namespace,
      Date.now() - 5000,
    );
    if (!host) throw Error("Match server is starting. Try again shortly.");
    await this.store.run(
      "INSERT INTO dime.rt_commands(namespace,user_id,connection_id,data,created) VALUES(?,?,?,?,?)",
      this.namespace,
      user,
      c.id,
      JSON.stringify(data),
      Date.now(),
    );
  }
  private async poll() {
    const interval = [...this.connections.values()].some((c) => c.fast)
      ? 40
      : 500;
    if (
      this.busy ||
      !this.connections.size ||
      Date.now() - this.polledAt < interval
    )
      return;
    this.polledAt = Date.now();
    this.busy = true;
    try {
      const list = [...this.connections.values()],
        now = Date.now(),
        heartbeats = list.filter((c) => now - c.heartbeat > 1800);
      for (const c of heartbeats) c.heartbeat = now;
      const heartbeatUpdates = Promise.all(
        heartbeats.map(async (c) => {
          const r = await this.store.run(
            "UPDATE dime.rt_presence SET heartbeat=? WHERE namespace=? AND user_id=? AND connection_id=?",
            now,
            this.namespace,
            c.user,
            c.id,
          );
          if (!r.changes) c.ws.close(4001, "Signed in elsewhere");
        }),
      );
      const pending = list
        .filter((c) => c.input)
        .map((c) => {
          const data = c.input!;
          c.input = undefined;
          return { user: c.user, connection: c.id, data };
        });
      const inputUpdate = pending.length
        ? this.store.run(
            `INSERT INTO dime.rt_inputs(namespace,user_id,connection_id,data,updated) SELECT ?,r."user",r.connection,r.data,? FROM jsonb_to_recordset(?::jsonb) AS r("user" text,connection text,data jsonb) ON CONFLICT(namespace,user_id) DO UPDATE SET connection_id=excluded.connection_id,data=excluded.data,updated=excluded.updated`,
            this.namespace,
            now,
            JSON.stringify(pending),
          )
        : Promise.resolve();
      const deliveries = this.store.all<{
        connection_id: string;
        message: unknown;
        id: string;
      }>(
        "DELETE FROM dime.rt_delivery WHERE namespace=? AND connection_id=ANY(?::text[]) RETURNING id,connection_id,message",
        this.namespace,
        list.map((c) => c.id),
      );
      const [,,delivery]=await Promise.allSettled([heartbeatUpdates,inputUpdate,deliveries]);
      if(delivery.status==='rejected')throw delivery.reason;
      const messages=delivery.value;
      messages.sort((a, b) => Number(a.id) - Number(b.id));
      for (const m of messages) {
        const c = list.find((c) => c.id === m.connection_id);
        if (c?.ws.readyState === 1) {
          const message = m.message as { type: string; lobby?: unknown };
          if (
            message.type === "idle" ||
            message.type === "finished" ||
            (message.type === "lobby" && !message.lobby)
          )
            c.fast = false;
          else if (
            message.type === "match" ||
            message.type === "waiting" ||
            message.type === "lobby"
          )
            c.fast = true;
          c.ws.send(JSON.stringify(m.message));
        }
      }
    } catch {
      /* Transient DB errors are retried; stale-input neutralization remains enforced by the worker. */
    } finally {
      this.busy = false;
    }
  }
  close() {
    if (this.timer) clearInterval(this.timer);
    for (const c of this.connections.values())
      c.ws.close(1012, "Server restarting");
    this.connections.clear();
    this.clients.clear();
  }
}
