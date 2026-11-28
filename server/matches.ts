import { randomUUID } from "node:crypto";
import type { WebSocket } from "ws";
import { createMatch3D } from "../src/engine/physics3d";
import { forgeLevel, ownedBuild } from "../src/domain/economy";
import { CATALOGUE_VERSION } from "../src/domain/catalogue";
import { TUNING } from "../src/engine/tuning";
import { botInput } from "../src/engine/bots";
import { familyBuild } from "../src/domain/families";
import { ARENAS } from "../src/engine/arenas";
import type { ArenaId } from "../src/engine/arenas";
import type {
  ControlInput,
  MatchConfig,
  MatchResult,
  MatchSnapshot,
  MatchEngine,
} from "../src/engine/contracts";
import { Store } from "./store";
import { Lobbies } from "./lobbies";
const bladeId = (i: number) =>
  i === 0 ? "player" : i === 1 ? "rival" : `blade-${i + 1}`;
interface Room {
  id: string;
  ids: string[];
  mode: "online" | "offline";
  engine: MatchEngine;
  inputs: Map<string, { input: ControlInput; at: number; seq: number }>;
  frames: Record<string, ControlInput>[];
  start: number;
  timer: ReturnType<typeof setInterval>;
  absent: Map<string, number>;
  finishing?: boolean;
  forfeits: Set<string>;
}
export class Matches {
  readonly clients = new Map<string, WebSocket>();
  readonly rooms = new Map<string, Room>();
  readonly queue = new Map<string, ArenaId>();
  private invites = new Map<
    string,
    {
      from: string;
      to: string;
      arena: ArenaId;
      expires: number;
      roomCode?: string;
    }
  >();
  readonly lobbies: Lobbies;
  private starting = new Set<string>();
  constructor(readonly store: Store) {
    this.lobbies = new Lobbies({
      send: (id, data) => this.send(id, data),
      online: (id) => this.online(id),
      active: (id) => this.active(id),
      name: async (id) => (await store.user(id))!.username,
      arena: (value) => this.requireArena(value),
      start: async (ids, arena, teams) =>
        this.start(ids, "online", arena, "raider", teams),
    });
  }
  send(id: string, data: unknown) {
    const ws = this.clients.get(id);
    if (ws?.readyState === 1 && ws.bufferedAmount < 1_000_000)
      ws.send(JSON.stringify(data));
  }
  online(id: string) {
    return this.clients.has(id);
  }
  active(id: string) {
    return [...this.rooms.values()].find(
      (r) => r.ids.includes(id) && !r.forfeits.has(id),
    );
  }
  attach(id: string, ws: WebSocket) {
    this.clients.get(id)?.close(4001, "Signed in elsewhere");
    this.clients.set(id, ws);
    this.lobbies.restore(id);
    const room = this.active(id);
    if (room) {
      room.absent.delete(id);
      room.inputs.delete(id);
      this.send(id, {
        type: "match",
        id: room.id,
        seat: room.ids.indexOf(id),
        config: room.engine.config,
        snapshot: room.engine.snapshot(),
      });
    }
  }
  detach(id: string, ws: WebSocket) {
    if (this.clients.get(id) !== ws) return;
    this.clients.delete(id);
    this.queue.delete(id);
    this.lobbies.disconnected(id);
    const room = this.active(id);
    if (room) room.absent.set(id, Date.now());
  }
  requireArena(arena: unknown): ArenaId {
    if (!ARENAS.some((a) => a.id === arena)) throw Error("Choose an arena.");
    return arena as ArenaId;
  }
  async command(id: string, data: Record<string, unknown>) {
    if (String(data.type).startsWith("room-")) {
      if (data.type === "room-create" || data.type === "room-join")
        this.queue.delete(id);
      await this.lobbies.command(id, data);
      return;
    }
    if (data.type === "input") {
      const room = this.active(id);
      if (!room || data.matchId !== room.id) return;
      const input = data.input as ControlInput,
        seq = Number(data.seq),
        old = room.inputs.get(id);
      if (
        !input ||
        ![input.x, input.z, seq].every(Number.isFinite) ||
        !Number.isInteger(seq) ||
        (old && seq <= old.seq)
      )
        return;
      room.inputs.set(id, {
        seq,
        at: Date.now(),
        input: {
          x: Math.max(-1, Math.min(1, input.x)),
          z: Math.max(-1, Math.min(1, input.z)),
          discharge: input.discharge === true,
          dash: input.dash === true,
          brace: input.brace === true,
        },
      });
      return;
    }
    if (data.type === "leave") {
      this.queue.delete(id);
      const room = this.active(id);
      if (room && room.ids.length > 2) {
        room.forfeits.add(id);
        room.engine.forfeit?.(bladeId(room.ids.indexOf(id)));
      } else if (room)
        await this.finish(room, {
          winnerId:
            room.mode === "online"
              ? room.ids[0] === id
                ? "rival"
                : "player"
              : "rival",
          reason: "disconnect",
          tick: Math.max(1, room.engine.snapshot().tick),
        });
      this.send(id, { type: "idle" });
      return;
    }
    if (this.active(id)) throw Error("Finish your current match.");
    if (
      this.lobbies.room(id) &&
      ["queue", "offline"].includes(String(data.type))
    )
      throw Error("Leave your room to use matchmaking.");
    if (data.type === "queue") {
      const arena = this.requireArena(data.arena);
      const other = [...this.queue.entries()].find(
        ([uid, a]) =>
          uid !== id && a === arena && this.clients.get(uid)?.readyState === 1,
      );
      if (other) {
        this.queue.delete(other[0]);
        this.queue.delete(id);
        await this.start([other[0], id], "online", arena);
      } else {
        this.queue.set(id, arena);
        this.send(id, { type: "waiting" });
      }
      return;
    }
    if (data.type === "offline") {
      const arena = this.requireArena(data.arena);
      await this.start(
        [id],
        "offline",
        arena,
        ["raider", "warden", "wisp"].includes(String(data.rivalStyle))
          ? (data.rivalStyle as "raider" | "warden" | "wisp")
          : "raider",
      );
      return;
    }
    if (data.type === "invite") {
      const to = String(data.to),
        arena = this.requireArena(data.arena);
      const friend = await this.store.one(
        "SELECT 1 FROM dime.friendships WHERE status='accepted' AND ((sender=? AND recipient=?) OR (sender=? AND recipient=?))",
        id,
        to,
        to,
        id,
      );
      if (!friend) throw Error("Add this player as a friend first.");
      if (!this.clients.has(to) || this.active(to))
        throw Error("Friend unavailable.");
      const token = randomUUID();
      this.invites.set(token, {
        from: id,
        to,
        arena,
        expires: Date.now() + 60000,
        roomCode: this.lobbies.room(id)?.code,
      });
      this.send(to, {
        type: "invite",
        token,
        from: (await this.store.user(id))!.username,
        arena,
        roomCode: this.lobbies.room(id)?.code,
      });
      this.send(id, { type: "notice", message: "INVITE SENT" });
      return;
    }
    if (data.type === "accept-invite") {
      const invitation = this.invites.get(String(data.token));
      if (
        !invitation ||
        invitation.to !== id ||
        invitation.expires < Date.now()
      )
        throw Error("Invite expired.");
      if (this.active(invitation.from) || !this.clients.has(invitation.from))
        throw Error("Friend unavailable.");
      this.invites.delete(String(data.token));
      if (invitation.roomCode) {
        await this.lobbies.command(id, {
          type: "room-join",
          code: invitation.roomCode,
        });
        return;
      }
      this.queue.delete(id);
      this.queue.delete(invitation.from);
      await this.start([invitation.from, id], "online", invitation.arena);
      return;
    }
  }
  async start(
    ids: string[],
    mode: Room["mode"],
    arenaId: ArenaId,
    rivalStyle: "raider" | "warden" | "wisp" = "raider",
    teams?: number[],
  ) {
    ids.forEach((id) => {
      if (this.active(id) || this.starting.has(id))
        throw Error("Player already in a match.");
    });
    ids.forEach((id) => {
      this.starting.add(id);
      this.queue.delete(id);
    });
    try {
      const config: MatchConfig = {
        engineVersion: "3d-1",
        arenaId,
        seed: Math.floor(Math.random() * 0xffffffff),
        catalogueVersion: CATALOGUE_VERSION,
        tuningVersion: TUNING.version,
        teams,
        playerNames: await Promise.all(
          ids.map(async (id) => (await this.store.user(id))!.username),
        ),
        builds: await Promise.all(
          ids.map(async (id) => ownedBuild(await this.store.profile(id))),
        ),
      };
      if (mode === "offline") {
        const level = forgeLevel(await this.store.profile(ids[0])).level,
          pool =
            level >= 3
              ? [
                  "razor",
                  "gyro",
                  "viper",
                  "needle",
                  "hammer",
                  "monolith",
                  "bulwark",
                  "vector",
                ]
              : ["razor", "gyro", "viper", "needle", "hammer"];
        config.builds = [
          ...config.builds,
          familyBuild(pool[config.seed % pool.length]),
        ];
        config.rivalStyle = rivalStyle;
      }
      const angle = (config.seed % 6283) / 1000;
      config.initial = config.builds.map((_, i) => {
        const a = angle + (i * 2 * Math.PI) / config.builds.length;
        return {
          xM: -Math.cos(a) * 0.3,
          zM: -Math.sin(a) * 0.3,
          vxMps: Math.cos(a + 0.28) * 0.55,
          vzMps: Math.sin(a + 0.28) * 0.55,
        };
      });
      const engine = createMatch3D(config),
        id = randomUUID();
      try {
        await this.store.run(
          "INSERT INTO dime.matches VALUES(?,?,?,?,?,?,?)",
          id,
          mode,
          JSON.stringify(ids),
          JSON.stringify(config),
          null,
          null,
          new Date().toISOString(),
        );
      } catch (error) {
        engine.dispose();
        throw error;
      }
      const room: Room = {
        id,
        ids,
        mode,
        engine,
        inputs: new Map(),
        frames: [],
        start: Date.now() + 3000,
        timer: setInterval(() => this.step(id), 1000 / 60),
        absent: new Map(),
        forfeits: new Set(),
      };
      this.rooms.set(id, room);
      ids.forEach((uid, seat) =>
        this.send(uid, {
          type: "match",
          id,
          seat,
          config,
          snapshot: engine.snapshot(),
          startsIn: 3000,
        }),
      );
      return id;
    } finally {
      ids.forEach((id) => this.starting.delete(id));
    }
  }
  step(id: string) {
    const r = this.rooms.get(id);
    if (!r || r.finishing || Date.now() < r.start) return;
    try {
      for (const [uid, at] of r.absent)
        if (Date.now() - at > 5000 && !r.forfeits.has(uid)) {
          if (r.ids.length > 2) {
            r.forfeits.add(uid);
            r.engine.forfeit?.(bladeId(r.ids.indexOf(uid)));
            continue;
          }
          void this.finish(r, {
            winnerId:
              r.mode === "online"
                ? r.ids[0] === uid
                  ? "rival"
                  : "player"
                : "rival",
            reason: "disconnect",
            tick: Math.max(1, r.engine.snapshot().tick),
          });
          return;
        }
      const before = r.engine.snapshot(),
        inputs: Record<string, ControlInput> = {};
      r.ids.forEach((uid, i) => {
        const packet = r.inputs.get(uid);
        inputs[bladeId(i)] =
          packet && Date.now() - packet.at < 300
            ? packet.input
            : { x: 0, z: 0, discharge: false };
      });
      if (r.mode === "offline")
        inputs.rival = botInput(
          before,
          "rival",
          r.engine.config.seed,
          r.engine.config.rivalStyle ?? "raider",
          r.engine.config.arenaId,
        );
      r.engine.step(1 / 60, inputs);
      r.frames.push(inputs);
      const snapshot = r.engine.snapshot(),
        events = r.engine.drainEvents();
      if (snapshot.tick % 4 === 0 || events.length || snapshot.result)
        r.ids.forEach((uid) =>
          this.send(uid, { type: "snapshot", id: r.id, snapshot, events }),
        );
      if (snapshot.result) void this.finish(r, snapshot.result);
    } catch {
      r.ids.forEach((uid) =>
        this.send(uid, {
          type: "error",
          message: "Match interrupted. No reward was issued.",
        }),
      );
      clearInterval(r.timer);
      r.engine.dispose();
      this.rooms.delete(id);
    }
  }
  async finish(r: Room, result: MatchResult) {
    if (!this.rooms.has(r.id) || r.finishing) return;
    r.finishing = true;
    clearInterval(r.timer);
    const snapshot: MatchSnapshot = { ...r.engine.snapshot(), result };
    try {
      await this.store.transaction(async () => {
        const row = (await this.store.one(
          "SELECT result FROM dime.matches WHERE id=? FOR UPDATE",
          r.id,
        )) as { result: string | null };
        if (row.result) return;
        await this.store.run(
          "UPDATE dime.matches SET result=?,frames=? WHERE id=? AND result IS NULL",
          JSON.stringify(result),
          JSON.stringify(r.frames),
          r.id,
        );
        for (const [i, uid] of r.ids.entries()) {
          const p = await this.store.profile(uid, true),
            forfeit = r.forfeits.has(uid),
            won =
              !forfeit &&
              (r.engine.config.teams
                ? result.winnerTeam === r.engine.config.teams[i]
                : result.winnerId === bladeId(i)),
            draw = !forfeit && !result.winnerId,
            credits =
              result.reason === "disconnect" || forfeit
                ? 0
                : 60 + (won ? 30 : 0);
          p.balance += credits;
          p.revision++;
          if (credits)
            p.ledger.push({
              id: r.id + ":reward",
              at: new Date().toISOString(),
              delta: credits,
              balance: p.balance,
              reason: "match-reward",
              reference: r.id,
            });
          p.matches[r.id] = {
            id: r.id,
            mode: "career",
            config: r.engine.config,
            completed: {
              ...result,
              ...(forfeit ? { reason: "disconnect" as const } : {}),
              winnerId: won ? "player" : draw ? null : "rival",
            },
            reward: credits,
          };
          await this.store.save(p);
          await this.store.run(
            "UPDATE dime.profiles SET wins=wins+?,losses=losses+?,draws=draws+? WHERE user_id=?",
            won ? 1 : 0,
            !won && !draw ? 1 : 0,
            draw ? 1 : 0,
            uid,
          );
          await this.store.event(
            uid,
            "match_completed",
            { mode: r.mode, won, draw, credits, reason: result.reason },
            "match:" + r.id,
          );
        }
      });
      for (const uid of r.ids)
        this.send(uid, { type: "finished", id: r.id, snapshot });
      this.lobbies.completed(r.id);
    } catch {
      for (const uid of r.ids)
        this.send(uid, {
          type: "error",
          message: "Could not save match. Please reconnect.",
        });
    } finally {
      r.engine.dispose();
      this.rooms.delete(r.id);
    }
  }
  close() {
    this.lobbies.close();
    for (const r of this.rooms.values()) {
      clearInterval(r.timer);
      r.engine.dispose();
    }
    this.rooms.clear();
    for (const ws of this.clients.values()) ws.close();
  }
}
