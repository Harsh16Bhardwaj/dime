import type { ArenaId } from "../engine/arenas";
export type RoomMode = "duel" | "teams" | "ffa";
export interface LobbyMember {
  id: string;
  name: string;
  team: 0 | 1;
  ready: boolean;
  online: boolean;
}
export interface LobbyState {
  code: string;
  host: string;
  arena: ArenaId;
  mode: RoomMode;
  phase: "waiting" | "playing";
  members: LobbyMember[];
  canStart: boolean;
}
