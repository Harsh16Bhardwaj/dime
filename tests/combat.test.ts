import { beforeAll, describe, expect, it } from "vitest";
import { STARTER, PRESETS, CATALOGUE_VERSION } from "../src/domain/catalogue";
import { coefficients, deriveBuild } from "../src/domain/build";
import { createMatch, initPhysics } from "../src/engine/physics";
import { discharge } from "../src/engine/discharge";
import { thermalStep } from "../src/engine/thermal";
import { strike, noImpact, addImpact, applyImpact } from "../src/engine/combat";
import { TUNING, rpmFromEnergy } from "../src/engine/tuning";
import { replayHeadless } from "../src/engine/replay";
import type { BladeState, ControlInput, InitialState } from "../src/engine/contracts";
beforeAll(initPhysics);
const dt = 1 / 60;
const d = deriveBuild(STARTER);
const energy = (rpm: number, inertia = d.axialInertiaKgM2) => 0.5 * inertia * (rpm * Math.PI / 30) ** 2;
function engine(initial: InitialState[] = [], builds = [STARTER, STARTER]) {
  return createMatch({ seed: 42, catalogueVersion: CATALOGUE_VERSION, tuningVersion: TUNING.version,
    builds, initial: [{ xM: 0, zM: 0, vxMps: 0, vzMps: 0, ...initial[0] },
      { xM: 0.7, zM: 0.2, vxMps: 0, vzMps: 0, ...initial[1] }, ...initial.slice(2)] });
}
function state(initial: InitialState = {}): BladeState {
  const e = engine([initial]);
  try { return { ...e.snapshot().blades[0], dischargeReady: 1 }; } finally { e.dispose(); }
}
function error(s: BladeState) { return s.ledger.initialJ + s.ledger.transferredJ - s.ledger.passiveLossJ
  - s.ledger.driveLossJ - s.ledger.contactLossJ - s.spinEnergyJ; }
describe("finite core and thermal safety", () => {
  it.each(["pulse", "surge", "reserve"])("accounts full %s charge without free rotational energy", id => {
    const build = structuredClone(STARTER); build.core.definitionId = id;
    const def = deriveBuild(build), e = engine([], [build, STARTER]);
    const s = { ...e.snapshot().blades[0], dischargeReady: 1 }; e.dispose();
    for (let n = 0; n < 400; n++) {
      const oldLoss = s.ledger.couplingLossJ;
      discharge(s, def, true, dt);
      thermalStep(s, def, s.ledger.couplingLossJ - oldLoss, dt);
      expect(error(s)).toBeCloseTo(0, 10);
      expect(s.chargeJ + s.ledger.consumedChargeJ).toBeCloseTo(def.core.capacityJ, 10);
      expect(s.ledger.transferredJ + s.ledger.couplingLossJ).toBeCloseTo(s.ledger.consumedChargeJ, 10);
      expect(rpmFromEnergy(s.spinEnergyJ, def.axialInertiaKgM2)).toBeLessThanOrEqual(15000 + 1e-8);
    }
    expect(s.chargeJ).toBeCloseTo(0, 10);
    expect(s.ledger.transferredJ).toBeLessThanOrEqual(def.core.capacityJ * def.core.efficiency + 1e-10);
  });
  it("gives larger RPM increment at low speed for equal delivered energy and distinguishes inertia", () => {
    const low = state({ spinEnergyJ: energy(3000) }), high = state({ spinEnergyJ: energy(9500) });
    for (let n = 0; n < 80; n++) { discharge(low, d, true, dt); discharge(high, d, true, dt); }
    expect(low.ledger.transferredJ).toBeCloseTo(high.ledger.transferredJ, 10);
    const increment = (s: BladeState, rpm: number) => rpmFromEnergy(s.spinEnergyJ, d.axialInertiaKgM2) - rpm;
    expect(increment(low, 3000)).toBeGreaterThan(increment(high, 9500));
    expect(rpmFromEnergy(3.2 + energy(3000, 2e-5), 2e-5)).toBeCloseTo(6179, 0);
    expect(rpmFromEnergy(3.2 + energy(9500, 2e-5), 2e-5)).toBeCloseTo(10928, 0);
    expect(rpmFromEnergy(4, 1e-5)).toBeGreaterThan(rpmFromEnergy(4, 3e-5));
  });
  it("preserves charge at the hard cap; empty/repeated activation and partial taps obey rest", () => {
    const capped = state({ spinEnergyJ: energy(15000) });
    discharge(capped, d, true, dt);
    expect(capped.chargeJ).toBe(4); expect(capped.limiter).toContain("hard limiter");
    const empty = state({ chargeJ: 0 }); discharge(empty, d, true, dt);
    expect(empty.ledger.transferredJ).toBe(0); expect(empty.limiter).toBe("empty core");
    const tap = state(); discharge(tap, d, true, dt);
    expect(tap.chargeJ).toBeCloseTo(3.95);
    discharge(tap, d, false, dt); discharge(tap, d, true, dt);
    expect(tap.chargeJ).toBeCloseTo(3.95);
    for (let n = 0; n < 12; n++) discharge(tap, d, false, dt);
    tap.dischargeReady = 1; discharge(tap, d, true, dt); expect(tap.chargeJ).toBeCloseTo(3.9);
  });
  it("derates hot/damaged recovery and requires cool plus release before thermal restart", () => {
    const cool = state({ spinEnergyJ: 1 }), hot = state({ spinEnergyJ: 1, heatC: 90, integrity: 30 });
    discharge(cool, d, true, dt); discharge(hot, d, true, dt);
    expect(hot.ledger.transferredJ).toBeLessThan(cool.ledger.transferredJ);
    const cutoff = state({ heatC: 100 }); discharge(cutoff, d, true, dt);
    expect(cutoff.chargeJ).toBe(4); expect(cutoff.limiter).toContain("thermal cutoff");
    cutoff.heatC = 84; discharge(cutoff, d, true, dt); expect(cutoff.chargeJ).toBe(4);
    for (let n = 0; n < 12; n++) discharge(cutoff, d, false, dt);
    cutoff.dischargeReady = 1; discharge(cutoff, d, true, dt); expect(cutoff.chargeJ).toBeLessThan(4);
  });
  it("stress depends on actual overspeed; cool elapsed time is not a heat penalty", () => {
    const safe = state({ spinEnergyJ: energy(8500) }), over = state({ spinEnergyJ: energy(12500) });
    for (let n = 0; n < 60; n++) { thermalStep(safe, d, 0, dt); thermalStep(over, d, 0, dt); }
    expect(safe.stressDamage).toBe(0); expect(over.stressDamage).toBeGreaterThan(0);
    const warm = state({ heatC: 90, spinEnergyJ: energy(3000) });
    for (let n = 0; n < 1800; n++) thermalStep(warm, d, 0, dt);
    expect(warm.heatC).toBeLessThan(50); expect(warm.stressDamage).toBe(0);
    expect(safe.heatC).toBe(25);
  });
});
describe("combat snapshots, ledger and elimination", () => {
  it("spin momentum matters on actual contact; damage bounded and glancing shapes differ", () => {
    const low = state({ spinEnergyJ: energy(3000) }), high = state({ spinEnergyJ: energy(9500) });
    expect(strike(high, d, d, 0.035, 1).damage).toBeGreaterThan(strike(low, d, d, 0.035, 1).damage);
    const fang = deriveBuild(PRESETS.Attack);
    expect(strike(high, fang, d, 0.035, 1).damage).toBeGreaterThan(strike(high, d, d, 0.035, 1).damage);
    expect(strike(high, fang, d, 0.035, 0).damage).toBeLessThan(strike(high, fang, d, 0.035, 1).damage);
    expect(strike(high, d, d, 100, 1).damage).toBeLessThan(20);
    const noContact = state(); applyImpact(noContact, noImpact()); expect(noContact.integrity).toBe(noContact.maxIntegrity);
  });
  it("aggregates simultaneous contacts independent of processing order and preserves symmetry", () => {
    const s = state(), high = state({ spinEnergyJ: energy(10000) });
    const hits = [strike(s, d, d, 0.02, 1), strike(high, d, d, 0.03, 0.5)];
    const a = noImpact(), b = noImpact(); hits.forEach(h => addImpact(a, h)); [...hits].reverse().forEach(h => addImpact(b, h));
    expect(a).toEqual(b);
    const ea = structuredClone(s), eb = structuredClone(s); applyImpact(ea, a); applyImpact(eb, b); expect(ea).toEqual(eb);
    const e = engine([{ xM: -0.15, vxMps: 1 }, { xM: 0.15, zM: 0, vxMps: -1 }]);
    try { for (let n = 0; n < 12; n++) e.step(dt, {});
      const [p, r] = e.snapshot().blades;
      expect(p.integrity).toBeCloseTo(r.integrity, 8); expect(p.spinEnergyJ).toBeCloseTo(r.spinEnergyJ, 8);
      expect(p.impactDamage).toBeGreaterThan(0); expect(p.contacts).toBe(1);
    } finally { e.dispose(); }
  });
  it("reconciles every engine tick including discharge, walls and contact; replay is exact", () => {
    const e = engine([{ xM: -0.15, vxMps: 1 }, { xM: 0.15, zM: 0, vxMps: -1 }]);
    const frames: Record<string, ControlInput>[] = [];
    try {
      for (let n = 0; n < 600 && !e.snapshot().result; n++) {
        const input = { player: { x: Math.sin(n / 40), z: 0, discharge: n < 25 || n > 200 && n < 260 } };
        frames.push(input); e.step(dt, input);
        e.snapshot().blades.forEach(s => { expect(error(s)).toBeCloseTo(0, 9);
          expect(s.rpm).toBeCloseTo(rpmFromEnergy(s.spinEnergyJ, d.axialInertiaKgM2), 9); });
      }
      expect(replayHeadless({ version: 1, config: e.config, frames })).toEqual(e.snapshot());
      expect(e.snapshot().blades[0].ledger.contactLossJ).toBeGreaterThan(0);
    } finally { e.dispose(); }
  });
  it("bursts on integrity zero, handles simultaneous burst draw, and never revives eliminated tops", () => {
    for (const simultaneous of [false, true]) {
      const e = engine([{ integrity: 0 }, { integrity: simultaneous ? 0 : 100 }]);
      try {
        e.step(dt, { player: { x: 0, z: 0, discharge: true } });
        const s = e.snapshot(); expect(s.blades[0].eliminatedBy).toBe("burst"); expect(s.blades[0].chargeJ).toBe(4);
        expect(s.result?.reason).toBe(simultaneous ? "draw" : "burst");
        expect(e.drainEvents().filter(v => v.type === "result")).toHaveLength(1);
        e.step(dt, { player: { x: 0, z: 0, discharge: true } }); expect(e.snapshot()).toEqual(s);
      } finally { e.dispose(); }
    }
    expect(coefficients(d.ratings).safeRpm).toBe(10000);
  });
  it("a zero-spin top cannot be revived before elimination by holding discharge", () => {
    const e = engine([{ spinEnergyJ: 0 }]);
    try { e.step(dt, { player: { x: 0, z: 0, discharge: true } });
      expect(e.snapshot().blades[0].active).toBe(false); expect(e.snapshot().blades[0].chargeJ).toBe(4);
    } finally { e.dispose(); }
  });
  it("actual overspeed can burst and an actual simultaneous impact can produce a draw", () => {
    const over = engine([{ spinEnergyJ: energy(14900), integrity: 1 }]);
    try { for (let n = 0; n < 20 && !over.snapshot().result; n++) over.step(dt, {});
      expect(over.snapshot().blades[0].eliminatedBy).toBe("burst");
      expect(over.snapshot().blades[0].stressDamage).toBeGreaterThan(0);
    } finally { over.dispose(); }
    const impact = engine([{ xM: -0.15, vxMps: 1, integrity: 0.1 }, { xM: 0.15, zM: 0, vxMps: -1, integrity: 0.1 }]);
    try { for (let n = 0; n < 20 && !impact.snapshot().result; n++) impact.step(dt, {});
      expect(impact.snapshot().result?.reason).toBe("draw");
      expect(impact.snapshot().blades.every(s => s.eliminatedBy === "burst")).toBe(true);
      expect(impact.drainEvents().filter(e => e.type === "contact")).toHaveLength(1);
    } finally { impact.dispose(); }
  });
  it("timeout uses actual integrity and excludes unused charge; four-way simultaneous draw emits once", () => {
    const e = createMatch({ ...engineConfig(), durationSeconds: dt, initial: [
      { integrity: 50, chargeJ: 4, xM: -0.4, zM: 0, vxMps: 0, vzMps: 0 },
      { integrity: 100, chargeJ: 0, xM: 0.4, zM: 0, vxMps: 0, vzMps: 0 }] });
    try { e.step(dt, {}); expect(e.snapshot().result?.winnerId).toBe("rival"); } finally { e.dispose(); }
    const four = createMatch({ ...engineConfig(), builds: [STARTER, STARTER, STARTER, STARTER],
      initial: Array.from({ length: 4 }, () => ({ integrity: 0 })) });
    try { four.step(dt, {}); expect(four.snapshot().result?.reason).toBe("draw");
      expect(four.drainEvents().filter(v => v.type === "result")).toHaveLength(1); } finally { four.dispose(); }
  });
});
function engineConfig() { return { seed: 42, builds: [STARTER, STARTER], catalogueVersion: CATALOGUE_VERSION, tuningVersion: TUNING.version }; }
