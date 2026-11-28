import type { ArenaId } from "./arenas";
import type { BladeBuild } from "../domain/catalogue";
export interface ControlInput {
  x: number;
  z: number;
  discharge: boolean;
  dash?: boolean;
  brace?: boolean;
}
export interface EnergyLedger {
  initialJ: number;
  passiveLossJ: number;
  driveLossJ: number;
  contactLossJ: number;
  transferredJ: number;
  consumedChargeJ: number;
  couplingLossJ: number;
  remainingJ: number;
}
export interface BladeState {
  inputSeq?: number;
  powerStatus?: string;
  powerCooldownSeconds?: number;
  forfeited?: boolean;
  discAbility?: string;
  discActive?: boolean;
  discEffect?: string;
  team?: number;
  tactic?: string;
  dashReady?: number;
  rivalStyle?: string;
  heatCause?: string;
  heatCauseUntil?: number;
  pose?: {
    yM: number;
    q: { x: number; y: number; z: number; w: number };
    tilt: number;
    grounded: boolean;
  };
  strain?: number;
  powerName?: string;
  powerPhase?: string;
  lastContactSlot?: string;
  mechanicalEnergyJ?: number;
  id: string;
  xM: number;
  zM: number;
  vxMps: number;
  vzMps: number;
  angleRad: number;
  spinEnergyJ: number;
  rpm: number;
  integrity: number;
  heatC: number;
  chargeJ: number;
  maxIntegrity: number;
  safeRpm: number;
  wobble: number;
  stressDamage: number;
  impactDamage: number;
  dischargeActive: boolean;
  dischargeReady: number;
  dischargeHeld: boolean;
  dischargeRest: number;
  thermalLatched: boolean;
  limiter: string;
  active: boolean;
  spinOutSeconds: number;
  eliminatedBy: "spin-out" | "ring-out" | "burst" | null;
  forceX: number;
  forceZ: number;
  inputX: number;
  inputZ: number;
  contacts: number;
  lastImpulseNs: number;
  initialSpinEnergyJ: number;
  maxRpm: number;
  ledger: EnergyLedger;
}
export interface LaunchSpec {
  power: number;
  aimRad: number;
}
/** Initial overrides are for headless calibration/practice fixtures, never account rewards. */
export interface InitialState {
  powerReadyAt?: number;
  yM?: number;
  tiltRad?: number;
  xM?: number;
  zM?: number;
  vxMps?: number;
  vzMps?: number;
  spinEnergyJ?: number;
  heatC?: number;
  integrity?: number;
  chargeJ?: number;
}
export interface MatchConfig {
  teams?: readonly number[];
  playerNames?: readonly string[];
  arenaId?: ArenaId;
  rivalStyle?: "raider" | "warden" | "wisp";
  engineVersion?: "3d-1";
  seed: number;
  catalogueVersion: string;
  tuningVersion: string;
  builds: readonly BladeBuild[];
  launches?: readonly LaunchSpec[];
  initial?: readonly InitialState[];
  durationSeconds?: number;
}
export interface MatchResult {
  winnerTeam?: number;
  winnerId: string | null;
  reason: "spin-out" | "ring-out" | "burst" | "timeout" | "draw" | "disconnect";
  tick: number;
}
export interface GameEvent {
  severity?: number;
  point?: { x: number; y: number; z: number };
  normal?: { x: number; y: number; z: number };
  ownSlot?: string;
  otherSlot?: string;
  id: string;
  tick: number;
  type:
    | "hazard"
    | "contact"
    | "wall-contact"
    | "eliminated"
    | "result"
    | "discharge-started"
    | "discharge-stopped"
    | "discharge-limited";
  participantId?: string;
  otherId?: string;
  impulseNs?: number;
  reason?: string;
}
export interface MatchSnapshot {
  tick: number;
  blades: readonly BladeState[];
  result: MatchResult | null;
}
export interface MatchEngine {
  readonly config: MatchConfig;
  forfeit?(id: string): void;
  step(dt: number, inputs: Readonly<Record<string, ControlInput>>): void;
  snapshot(): MatchSnapshot;
  drainEvents(): GameEvent[];
  dispose(): void;
}
