import { powerFor } from "../domain/families";
import type { BladeBuild } from "../domain/catalogue";
export interface PowerState {
  family: ReturnType<typeof powerFor>;
  mastery: number;
  reserve: number;
  committed: number;
  spent: number;
  heat: number;
  work: number;
  strain: number;
  latched: boolean;
  phase: "idle" | "armed" | "active";
  readyAt: number;
  endAt: number;
  held: boolean;
}
export function createPower(build: BladeBuild): PowerState {
  const family = powerFor(build);
  return {
    family,
    mastery: Math.min(5, Math.max(1, build.core.mastery ?? 1)),
    reserve: family.coreJ,
    committed: 0,
    spent: 0,
    heat: 0,
    work: 0,
    strain: 0,
    latched: false,
    phase: "idle",
    readyAt: 6,
    endAt: 0,
    held: false,
  };
}
export function activatePower(s: PowerState, t: number, grounded: boolean) {
  const p = s.family.power;
  if (
    s.phase !== "idle" ||
    t < s.readyAt ||
    s.latched ||
    s.strain >= 85 ||
    s.strain + p.strain >= 100 ||
    s.reserve + 1e-9 < p.costJ ||
    (p.grounded && !grounded)
  )
    return false;
  if (p.kind === "contact_counter") {
    s.reserve -= p.armingJ!;
    s.spent += p.armingJ!;
    s.heat += p.armingJ!;
    s.strain += p.armingStrain!;
    s.phase = "armed";
    s.endAt = t + p.windowMs! / 1000;
  } else {
    s.reserve -= p.costJ;
    s.committed = p.costJ;
    s.strain += p.strain;
    s.phase = "active";
    s.endAt = t + p.durationMs / 1000;
  }
  s.readyAt = s.endAt + p.cooldownMs / 1000;
  return true;
}
export function counterContact(
  s: PowerState,
  t: number,
  slot: string,
  closing: number,
  grounded: boolean,
) {
  const p = s.family.power;
  if (
    s.phase !== "armed" ||
    t >= s.endAt ||
    !grounded ||
    !p.eligibleContactSlots?.includes(slot) ||
    closing < (p.minimumClosingSpeedMps ?? 0.25) ||
    s.latched
  )
    return;
  const cost = p.costJ - p.armingJ!;
  if (s.reserve + 1e-9 < cost) return;
  s.reserve -= cost;
  s.committed = cost;
  s.strain += p.strain - p.armingStrain!;
  s.phase = "active";
  s.endAt = t + p.durationMs / 1000;
  s.readyAt = s.endAt + p.cooldownMs / 1000;
}
export function powerStep(
  s: PowerState,
  t: number,
  dt: number,
  pressed: boolean,
  grounded: boolean,
) {
  s.strain = Math.max(0, s.strain - 3 * dt);
  if (s.latched && s.strain <= 60) s.latched = false;
  const started = pressed && !s.held && activatePower(s, t, grounded);
  s.held = pressed;
  let work = 0;
  if (s.phase === "armed" && t >= s.endAt) s.phase = "idle";
  if (s.phase === "active") {
    const p = s.family.power;
    if (s.latched || (p.grounded && !grounded)) {
      s.heat += s.committed;
      s.spent += s.committed;
      s.committed = 0;
      s.phase = "idle";
    } else {
      const cost = Math.min(
          s.committed,
          ((p.costJ - (p.kind === "contact_counter" ? p.armingJ! : 0)) /
            (p.durationMs / 1000)) *
            dt,
        ),
        eff =
          p.parameter === "mechanicalEfficiency" ? p.values[s.mastery - 1] : 0;
      s.committed -= cost;
      s.spent += cost;
      work = cost * eff;
      s.work += work;
      s.heat += cost - work;
      if (s.committed < 1e-9 || t >= s.endAt) {
        s.heat += s.committed;
        s.spent += s.committed;
        s.committed = 0;
        s.phase = "idle";
      }
    }
  }
  return { started, work };
}
export function addHeat(s: PowerState, strain: number) {
  s.strain = Math.min(100, s.strain + Math.max(0, strain));
  if (s.strain >= 100) s.latched = true;
}
export function protection(s: PowerState, slot: string) {
  if (s.phase !== "active") return 0;
  return (s.family.power.kind === "guard_brace" &&
    ["ring", "disc"].includes(slot)) ||
    (s.family.id === "monolith" && slot === "hub")
    ? s.family.power.values[s.mastery - 1]
    : 0;
}

export function powerStatus(
  s: PowerState,
  t: number,
  grounded: boolean,
  tactic = "ready",
) {
  if (s.phase === "armed") return "ARMED";
  if (s.phase === "active") return "ACTIVE";
  if (s.latched) return "COOL TO 60%";
  if (s.reserve + 1e-9 < s.family.power.costJ) return s.reserve>1e-6?"LOW CORE":"CORE EMPTY";
  if (t < s.readyAt) return "WAIT " + Math.ceil(s.readyAt - t) + "s";
  if (s.strain >= 85 || s.strain + s.family.power.strain >= 100)
    return "TOO HOT";
  if (tactic === "dash" || tactic === "recovery") return "RECOVERING";
  if (s.family.power.grounded && !grounded) return "NEED GRIP";
  return "READY";
}
