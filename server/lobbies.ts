import { randomInt } from "node:crypto";
import type { LobbyState, RoomMode } from "../src/domain/lobby";
import type { ArenaId } from "../src/engine/arenas";
interface State extends Omit<LobbyState, "canStart"> {
  matchId?: string;
}
interface Host {
  send: (id: string, data: unknown) => void;
  online: (id: string) => boolean;
  active: (id: string) => unknown;
  start: (ids: string[], arena: ArenaId, teams?: number[]) => Promise<string>;
  name: (id: string) => Promise<string>;
  arena: (value: unknown) => ArenaId;
}
/** Match-worker owned room authority. Every action checks membership and host permissions. */
export class Lobbies {
  readonly rooms = new Map<string, State>();
  private membership = new Map<string, string>();
  constructor(private host: Host) {}
  room(id: string) {
    const code = this.membership.get(id);
    return code ? this.rooms.get(code) : undefined;
  }
  private member(room: State, id: string) {
    const member = room.members.find((m) => m.id === id);
    if (!member) throw Error("Join this room first.");
    return member;
  }
  private requireHost(room: State, id: string) {
    this.member(room, id);
    if (room.host !== id) throw Error("Only the host can do that.");
  }
  private waiting(room: State) {
    if (room.phase !== "waiting") throw Error("Wait for this match to finish.");
  }
  private snapshot(r: State): LobbyState {
    const members = r.members.map((m) => ({
        ...m,
        online: this.host.online(m.id),
      })),
      count = members.length,
      balanced =
        members.filter((m) => m.team === 0).length === 2 &&
        members.filter((m) => m.team === 1).length === 2;
    return {
      code: r.code,
      host: r.host,
      arena: r.arena,
      mode: r.mode,
      phase: r.phase,
      members,
      canStart:
        r.phase === "waiting" &&
        members.every((m) => m.online && m.ready) &&
        (r.mode === "teams"
          ? count === 4 && balanced
          : r.mode === "duel"
            ? count === 2
            : count >= 2),
    };
  }
  broadcast(room: State) {
    const state = this.snapshot(room);
    for (const m of room.members)
      this.host.send(m.id, { type: "lobby", lobby: state });
  }
  restore(id: string) {
    const r = this.room(id);
    if (r) {
      this.member(r, id).online = true;
      this.broadcast(r);
    }
  }
  disconnected(id: string) {
    const r = this.room(id);
    if (!r) return;
    const m = this.member(r, id);
    m.ready = false;
    m.online = false;
    this.broadcast(r);
    setTimeout(() => {
      if (this.host.online(id) || !this.rooms.has(r.code)) return;
      this.remove(r, id);
    }, 6500).unref();
  }
  private remove(r: State, id: string) {
    r.members = r.members.filter((m) => m.id !== id);
    this.membership.delete(id);
    if (!r.members.length) {
      this.rooms.delete(r.code);
      return;
    }
    if (r.host === id)
      r.host =
        r.members.find((m) => this.host.online(m.id))?.id ?? r.members[0].id;
    this.broadcast(r);
  }
  completed(matchId: string) {
    for (const r of this.rooms.values())
      if (r.matchId === matchId) {
        r.phase = "waiting";
        r.matchId = undefined;
        r.members.forEach((m) => (m.ready = false));
        this.broadcast(r);
      }
  }
  close() {
    this.rooms.clear();
    this.membership.clear();
  }
  async command(id: string, data: Record<string, unknown>) {
    if (data.type === "room-create") {
      if (this.room(id)) throw Error("Leave your current room first.");
      if (this.host.active(id)) throw Error("Finish your match first.");
      let code = "";
      do {
        code = Array.from(
          { length: 6 },
          () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(32)],
        ).join("");
      } while (this.rooms.has(code));
      const r: State = {
        code,
        host: id,
        arena: this.host.arena(data.arena),
        mode: "duel",
        phase: "waiting",
        members: [
          {
            id,
            name: await this.host.name(id),
            team: 0,
            ready: false,
            online: true,
          },
        ],
      };
      this.rooms.set(code, r);
      this.membership.set(id, code);
      this.broadcast(r);
      return;
    }
    if (data.type === "room-join") {
      if (this.room(id)) throw Error("Leave your current room first.");
      if (this.host.active(id)) throw Error("Finish your match first.");
      const r = this.rooms.get(String(data.code).trim().toUpperCase());
      if (!r) throw Error("Room not found.");
      this.waiting(r);
      if (r.members.length >= (r.mode === "duel" ? 2 : 4))
        throw Error("Room is full.");
      const team =
        r.members.filter((m) => m.team === 0).length >
        r.members.filter((m) => m.team === 1).length
          ? 1
          : 0;
      r.members.push({
        id,
        name: await this.host.name(id),
        team,
        ready: false,
        online: true,
      });
      this.membership.set(id, r.code);
      this.broadcast(r);
      return;
    }
    const r = this.room(id);
    if (!r) throw Error("Join a room first.");
    this.member(r, id);
    if (data.type === "room-leave") {
      if (this.host.active(id)) throw Error("Exit the match first.");
      this.remove(r, id);
      this.host.send(id, { type: "lobby", lobby: null });
      return;
    }
    this.waiting(r);
    if (data.type === "room-settings") {
      this.requireHost(r, id);
      const arena =
        data.arena === undefined ? r.arena : this.host.arena(data.arena);
      if (
        data.mode !== undefined &&
        !["duel", "teams", "ffa"].includes(String(data.mode))
      )
        throw Error("Choose a mode.");
      if (data.mode === "duel" && r.members.length > 2)
        throw Error("Duel rooms hold two players.");
      r.arena = arena;
      if (data.mode !== undefined) {
        r.mode = data.mode as RoomMode;
        r.members.forEach((m, i) => (m.team = (i % 2) as 0 | 1));
      }
      r.members.forEach((m) => (m.ready = false));
    } else if (data.type === "room-team") {
      if (r.mode !== "teams") throw Error("Choose Teams mode first.");
      if (data.team !== 0 && data.team !== 1) throw Error("Choose a side.");
      const m = this.member(r, id);
      if (
        m.team !== data.team &&
        r.members.filter((m) => m.team === data.team).length >= 2
      )
        throw Error("That side is full.");
      m.team = data.team;
      m.ready = false;
    } else if (data.type === "room-ready") {
      this.member(r, id).ready = data.ready === true;
    } else if (data.type === "room-kick") {
      this.requireHost(r, id);
      const target = String(data.id);
      if (target === id) throw Error("Use Leave to exit.");
      this.member(r, target);
      this.remove(r, target);
      this.host.send(target, { type: "lobby", lobby: null });
      this.host.send(target, {
        type: "notice",
        message: "You were removed from the room.",
      });
    } else if (data.type === "room-host") {
      this.requireHost(r, id);
      const target = this.member(r, String(data.id));
      if (!this.host.online(target.id)) throw Error("Player is offline.");
      r.host = target.id;
    } else if (data.type === "room-start") {
      this.requireHost(r, id);
      if (!this.snapshot(r).canStart)
        throw Error(
          "Every player must be ready; teams need two players per side.",
        );
      r.phase = "playing";
      this.broadcast(r);
      try {
        r.matchId = await this.host.start(
          r.members.map((m) => m.id),
          r.arena,
          r.mode === "teams" ? r.members.map((m) => m.team) : undefined,
        );
      } catch (e) {
        r.phase = "waiting";
        this.broadcast(r);
        throw e;
      }
    } else throw Error("Unknown room action.");
    this.broadcast(r);
  }
}
