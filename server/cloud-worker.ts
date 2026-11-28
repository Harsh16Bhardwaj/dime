import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import type { WebSocket } from "ws";
import { Store } from "./store";
import { Matches } from "./matches";
import { initPhysics3D } from "../src/engine/physics3d";
import { realtimeNamespace } from "./cloud-gateway";
interface Peer {
  user_id: string;
  connection_id: string;
  heartbeat: string;
}
interface Delivery {
  connection_id: string;
  message: Record<string, unknown>;
}
/** One leased, continuously running worker owns physics; WebSocket functions are independent gateways. */
export class CloudWorker {
  readonly id = randomUUID();
  readonly namespace = realtimeNamespace();
  readonly matches: Matches;
  private peers = new Map<string, Peer>();
  private outbox: Delivery[] = [];
  private busy = false;
  private owned = false;
  private heartbeat = 0;
  private leaseAt = 0;
  private cleanupAt = 0;
  private statusSignature = "";
  private polledAt = 0;
  private timer: ReturnType<typeof setInterval> | undefined;
  draining = false;
  constructor(readonly store: Store) {
    this.matches = new Matches(store);
  }
  get healthy() {
    return Date.now() - this.heartbeat < 15000;
  }
  start() {
    this.heartbeat = Date.now();
    this.timer = setInterval(() => void this.poll(), 40);
    void this.poll();
  }
  private buffer(connection_id: string, raw: string) {
    const message = JSON.parse(raw) as Record<string, unknown>;
    if (message.type === "snapshot") {
      const prior = this.outbox.findLast(
        (d) =>
          d.connection_id === connection_id &&
          d.message.type === "snapshot" &&
          d.message.id === message.id,
      );
      if (prior) {
        prior.message = {
          ...message,
          events: [
            ...((prior.message.events ?? []) as unknown[]),
            ...((message.events ?? []) as unknown[]),
          ],
        };
        return;
      }
    }
    this.outbox.push({ connection_id, message });
  }
  private async poll() {
    const interval = !this.peers.size && !this.matches.rooms.size ? 1000 : 40;
    if (this.busy || Date.now() - this.polledAt < interval) return;
    this.polledAt = Date.now();
    this.busy = true;
    try {
      const now = Date.now();
      if (now - this.leaseAt > 1000) {
        const lease = await this.store.one(
          "INSERT INTO dime.rt_host(namespace,owner,heartbeat) VALUES(?,?,?) ON CONFLICT(namespace) DO UPDATE SET owner=excluded.owner,heartbeat=excluded.heartbeat WHERE dime.rt_host.owner=excluded.owner OR dime.rt_host.heartbeat<? RETURNING owner",
          this.namespace,
          this.id,
          now,
          now - 5000,
        );
        this.leaseAt = now;
        if (!lease) {
          if (this.owned) {
            this.matches.close();
            this.peers.clear();
            this.outbox = [];
          }
          this.owned = false;
          this.heartbeat = now;
          return;
        }
        if (!this.owned) {
          this.owned = true;
          const interrupted = await this.store.all<{
            connection_id: string;
            room_id: string | null;
          }>(
            "SELECT connection_id,room_id FROM dime.rt_presence WHERE namespace=?",
            this.namespace,
          );
          for (const p of interrupted) {
            this.outbox.push({
              connection_id: p.connection_id,
              message: { type: "lobby", lobby: null },
            });
            if (p.room_id)
              this.outbox.push(
                { connection_id: p.connection_id, message: { type: "idle" } },
                {
                  connection_id: p.connection_id,
                  message: {
                    type: "error",
                    message:
                      "Match interrupted by a server restart. No reward was issued.",
                  },
                },
              );
          }
          await this.store.run(
            "UPDATE dime.rt_presence SET room_id=NULL WHERE namespace=?",
            this.namespace,
          );
        }
      }
      if (!this.owned) return;
      const [peers, commands, inputs] = await Promise.all([
        this.store.all<Peer>(
          "SELECT user_id,connection_id,heartbeat FROM dime.rt_presence WHERE namespace=? AND heartbeat>?",
          this.namespace,
          now - 6500,
        ),
        this.store.all<{
          id: string;
          user_id: string;
          connection_id: string;
          data: Record<string, unknown>;
        }>(
          "DELETE FROM dime.rt_commands WHERE namespace=? RETURNING id,user_id,connection_id,data",
          this.namespace,
        ),
        this.store.all<{
          user_id: string;
          connection_id: string;
          data: Record<string, unknown>;
        }>(
          "SELECT user_id,connection_id,data FROM dime.rt_inputs WHERE namespace=? AND updated>?",
          this.namespace,
          now - 500,
        ),
      ]);
      for (const [id, p] of this.peers)
        if (
          !peers.some(
            (x) => x.user_id === id && x.connection_id === p.connection_id,
          )
        ) {
          const socket = this.matches.clients.get(id);
          if (socket) this.matches.detach(id, socket);
          this.peers.delete(id);
        }
      for (const p of peers)
        if (!this.peers.has(p.user_id)) {
          const socket = {
            readyState: 1,
            bufferedAmount: 0,
            send: (raw: string) => this.buffer(p.connection_id, raw),
            close: () => {},
          } as unknown as WebSocket;
          this.peers.set(p.user_id, p);
          this.matches.attach(p.user_id, socket);
        }
      for (const input of inputs)
        if (
          this.peers.get(input.user_id)?.connection_id === input.connection_id
        )
          await this.matches.command(input.user_id, input.data);
      for (const c of commands.sort((a, b) => Number(a.id) - Number(b.id))) {
        if (this.peers.get(c.user_id)?.connection_id !== c.connection_id)
          continue;
        try {
          if (
            this.draining &&
            !["input", "leave"].includes(String(c.data.type))
          )
            throw Error("Match server is updating. Try again shortly.");
          await this.matches.command(c.user_id, c.data);
        } catch (e) {
          this.buffer(
            c.connection_id,
            JSON.stringify({
              type: "error",
              message:
                e instanceof Error && !("code" in e)
                  ? e.message
                  : "Match unavailable. Try again.",
            }),
          );
        }
      }
      const status = peers.map((p) => ({
        user: p.user_id,
        room: this.matches.active(p.user_id)?.id ?? null,
      }));
      const signature = JSON.stringify(status);
      if (status.length && signature !== this.statusSignature) {
        await this.store.run(
          'UPDATE dime.rt_presence p SET room_id=r.room FROM jsonb_to_recordset(?::jsonb) AS r("user" text,room text) WHERE p.namespace=? AND p.user_id=r."user"',
          JSON.stringify(status),
          this.namespace,
        );
        this.statusSignature = signature;
      }
      const batch = this.outbox.splice(0);
      if (batch.length) {
        try {
          await this.store.run(
            "INSERT INTO dime.rt_delivery(namespace,connection_id,message,created) SELECT ?,r.connection_id,r.message,? FROM jsonb_to_recordset(?::jsonb) AS r(connection_id text,message jsonb)",
            this.namespace,
            now,
            JSON.stringify(batch),
          );
        } catch (error) {
          this.outbox.unshift(...batch);
          throw error;
        }
      }
      if (now - this.cleanupAt > 30000) {
        this.cleanupAt = now;
        await Promise.all([
          this.store.run(
            "DELETE FROM dime.rt_delivery WHERE namespace=? AND created<?",
            this.namespace,
            now - 30000,
          ),
          this.store.run(
            "DELETE FROM dime.rt_presence WHERE namespace=? AND heartbeat<?",
            this.namespace,
            now - 60000,
          ),
          this.store.run(
            "DELETE FROM dime.rt_inputs WHERE namespace=? AND updated<?",
            this.namespace,
            now - 30000,
          ),
        ]);
      }
      this.heartbeat = Date.now();
    } catch {
      if (Date.now() - this.heartbeat > 4500 && this.owned) {
        this.matches.close();
        this.peers.clear();
        this.outbox = [];
        this.owned = false;
        this.leaseAt = 0;
      }
    } finally {
      this.busy = false;
    }
  }
  async close() {
    if (this.timer) clearInterval(this.timer);
    while (this.busy) await new Promise((r) => setTimeout(r, 20));
    this.polledAt = 0;
    await this.poll();
    this.matches.close();
    await this.store.run(
      "DELETE FROM dime.rt_host WHERE namespace=? AND owner=?",
      this.namespace,
      this.id,
    );
  }
}
if (process.argv[1]?.replaceAll("\\", "/").endsWith("/cloud-worker.ts")) {
  if (!process.env.DATABASE_URL) throw Error("DATABASE_URL is required.");
  const store = new Store(process.env.DATABASE_URL);
  await store.init();
  await initPhysics3D();
  const worker = new CloudWorker(store);
  worker.start();
  const health = createServer((req, res) => {
    res.statusCode = req.url === "/health" && worker.healthy ? 200 : 503;
    res.end("DIME match worker");
  });
  health.listen(Number(process.env.PORT ?? 8080), "0.0.0.0");
  console.log("DIME cloud match worker ready");
  const stop = () => {
    worker.draining = true;
    const poll = setInterval(() => {
      if (!worker.matches.rooms.size) {
        clearInterval(poll);
        void worker
          .close()
          .then(() => store.close())
          .then(() => health.close(() => process.exit(0)));
      }
    }, 200);
    setTimeout(() => process.exit(0), 110000).unref();
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}
