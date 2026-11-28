import { beforeAll, describe, expect, it } from "vitest";
import {
  CATALOGUE_VERSION,
  CHALLENGER,
  STARTER,
} from "../src/domain/catalogue";
import type { MatchConfig, ControlInput } from "../src/engine/contracts";
import { createMatch, initPhysics } from "../src/engine/physics";
import { rpmFromEnergy, TUNING } from "../src/engine/tuning";
import { FixedClock } from "../src/engine/clock";
import { budgetDrive } from "../src/engine/energy";
import {
  cameraRelative,
  keyboardInput,
  normalizeInput,
  ZERO_INPUT,
} from "../src/engine/input";
import { botInput } from "../src/engine/bots";
import { replayHeadless } from "../src/engine/replay";
import { deriveBuild } from "../src/domain/build";
beforeAll(() => initPhysics());
const dt = TUNING.fixedDtSeconds;
function config(extra: Partial<MatchConfig> = {}): MatchConfig {
  return {
    seed: 42,
    catalogueVersion: CATALOGUE_VERSION,
    tuningVersion: TUNING.version,
    builds: [STARTER, CHALLENGER],
    ...extra,
  };
}
function resting(extra: Partial<MatchConfig> = {}): MatchConfig {
  return config({
    initial: [
      { xM: -0.25, zM: 0, vxMps: 0, vzMps: 0 },
      { xM: 0.25, zM: 0, vxMps: 0, vzMps: 0 },
    ],
    ...extra,
  });
}
const forward: ControlInput = { x: 1, z: 0, discharge: false };
describe("force input contract", () => {
  it("cancels opposing keys, normalizes diagonals, preserves analog and deadzone", () => {
    expect(keyboardInput(new Set(["KeyW", "KeyS", "KeyA", "KeyD"]))).toEqual(
      ZERO_INPUT,
    );
    expect(
      Math.hypot(
        ...[
          keyboardInput(new Set(["KeyW", "KeyD"])).x,
          keyboardInput(new Set(["KeyW", "KeyD"])).z,
        ],
      ),
    ).toBeCloseTo(1);
    expect(normalizeInput(0.06, 0, 0.12)).toEqual(ZERO_INPUT);
    expect(normalizeInput(0.56, 0, 0.12).x).toBeCloseTo(0.5);
    expect(normalizeInput(NaN, 1)).toEqual(ZERO_INPUT);
    const input = cameraRelative(normalizeInput(1, -1));
    expect(Math.hypot(input.x, input.z)).toBeCloseTo(1);
  });
  it("budgets work at zero velocity, bounds empty reservoirs and never refunds braking", () => {
    expect(budgetDrive(0.1, 0, 0, 0, 0.045, 1, dt).lossJ).toBeGreaterThan(0);
    expect(budgetDrive(0.1, 0, 0, 0, 0.045, 0, dt)).toEqual({
      fx: 0,
      fz: 0,
      lossJ: 0,
    });
    expect(
      budgetDrive(-0.1, 0, 1, 0, 0.045, 1, dt).lossJ,
    ).toBeGreaterThanOrEqual(0);
    const b = budgetDrive(0.1, 0.1, 10, 10, 0.045, 1e-8, dt);
    expect(b.lossJ).toBeLessThanOrEqual(1e-8);
    expect(b.fx).toBeLessThan(0.1);
  });
});
describe("fixed step physics and energy", () => {
  it("derives live thousands of RPM every tick, loses idle spin and reconciles its ledger", () => {
    const e = createMatch(resting());
    try {
      let prev = e.snapshot().blades[0].spinEnergyJ;
      expect(e.snapshot().blades[0].rpm).toBeGreaterThan(6000);
      for (let n = 0; n < 600; n++) {
        e.step(dt, { player: n < 300 ? forward : ZERO_INPUT });
        const s = e.snapshot().blades[0];
        expect(s.spinEnergyJ).toBeLessThanOrEqual(prev);
        prev = s.spinEnergyJ;
        expect(s.rpm).toBeCloseTo(
          rpmFromEnergy(s.spinEnergyJ, deriveBuild(STARTER).axialInertiaKgM2),
          9,
        );
        expect(
          s.ledger.initialJ + s.ledger.transferredJ - s.ledger.contactLossJ -
            s.ledger.passiveLossJ -
            s.ledger.driveLossJ -
            s.spinEnergyJ,
        ).toBeCloseTo(0, 10);
      }
      expect(e.snapshot().blades[0].ledger.driveLossJ).toBeGreaterThan(0);
      expect(e.snapshot().blades[0].ledger.passiveLossJ).toBeGreaterThan(0);
    } finally {
      e.dispose();
    }
  });
  it("release coasts rather than teleports; higher mass reduces acceleration under the same force", () => {
    const heavy = structuredClone(STARTER);
    heavy.disc.definitionId = "orbit";
    const make = (build: typeof STARTER) =>
      createMatch(
        resting({
          builds: [build, STARTER],
          initial: [
            { xM: 0, zM: 0.15, vxMps: 0, vzMps: 0 },
            { xM: 0.6, zM: 0.1, vxMps: 0, vzMps: 0 },
          ],
        }),
      );
    const light = make(STARTER),
      dense = make(heavy);
    try {
      light.step(dt, { player: forward });
      dense.step(dt, { player: forward });
      expect(light.snapshot().blades[0].vxMps).toBeGreaterThan(
        dense.snapshot().blades[0].vxMps,
      );
      for (let n = 0; n < 20; n++) light.step(dt, { player: forward });
      const before = light.snapshot().blades[0];
      light.step(dt, {});
      const after = light.snapshot().blades[0];
      expect(after.inputX).toBe(0);
      expect(after.forceX).toBe(0);
      expect(after.vxMps).toBeGreaterThan(0);
      expect(after.xM).toBeGreaterThan(before.xM);
    } finally {
      light.dispose();
      dense.dispose();
    }
  });
  it("has identical input-tick outcomes at 30/60/120 Hz render cadence", () => {
    const outputs = [30, 60, 120].map((hz) => {
      const e = createMatch(config());
      const clock = new FixedClock();
      try {
        for (let frame = 0; frame < hz * 4; frame++)
          clock.advance(1 / hz, () => {
            const snap = e.snapshot();
            e.step(dt, {
              player: { x: Math.sin(snap.tick / 50), z: 0.2, discharge: false },
              rival: botInput(snap, "rival", 42),
            });
          });
        return e.snapshot();
      } finally {
        e.dispose();
      }
    });
    expect(outputs[0].tick).toBe(240);
    expect(outputs[1]).toEqual(outputs[0]);
    expect(outputs[2]).toEqual(outputs[0]);
  });
  it("caps catch-up after a suspended frame and resets pause residue", () => {
    const clock = new FixedClock();
    let ticks = 0;
    clock.advance(60, () => ticks++);
    expect(ticks).toBe(5);
    clock.advance(dt / 2, () => ticks++);
    clock.reset();
    clock.advance(dt / 2, () => ticks++);
    expect(ticks).toBe(5);
  });
  it("records all player/bot inputs for an exact same-build replay", () => {
    const c = config(),
      e = createMatch(c),
      frames: Record<string, ControlInput>[] = [];
    try {
      for (let i = 0; i < 300; i++) {
        const s = e.snapshot();
        const inputs = {
          player: normalizeInput(Math.sin(i / 30), 0.4),
          rival: botInput(s, "rival", 42),
        };
        frames.push(inputs);
        e.step(dt, inputs);
      }
      expect(replayHeadless({ version: 1, config: c, frames })).toEqual(
        e.snapshot(),
      );
    } finally {
      e.dispose();
    }
  });
  it("freezes config and returns detached snapshots; validates dt and releases resources idempotently", () => {
    const c = config(),
      e = createMatch(c);
    c.seed = 12;
    expect(e.config.seed).toBe(42);
    expect(Object.isFrozen(e.config.builds[0])).toBe(true);
    const s = e.snapshot();
    s.blades[0].xM = 5;
    expect(e.snapshot().blades[0].xM).not.toBe(5);
    expect(() => e.step(0.1, {})).toThrow();
    e.dispose();
    e.dispose();
    expect(() => e.snapshot()).toThrow();
    expect(() => createMatch(config({ seed: NaN }))).toThrow();
    expect(() =>
      createMatch(config({ launches: [{ power: NaN, aimRad: 0 }] })),
    ).toThrow();
    expect(() =>
      createMatch(config({ initial: [{ spinEnergyJ: -1 }] })),
    ).toThrow();
  });
});
describe("contacts, boundaries and exactly-once results", () => {
  it.each([1, 10, 15])(
    "resolves a head-on %s m/s contact once without tunneling or extra knockback",
    (speed) => {
      const e = createMatch(
        resting({
          builds: [STARTER, STARTER],
          initial: [
            { xM: -0.15, zM: 0, vxMps: speed, vzMps: 0 },
            { xM: 0.15, zM: 0, vxMps: -speed, vzMps: 0 },
          ],
        }),
      );
      try {
        const events = [];
        for (let i = 0; i < (speed >= 10 ? 3 : 12); i++) {
          e.step(dt, {});
          events.push(...e.drainEvents());
        }
        const s = e.snapshot();
        expect(s.blades[0].xM).toBeLessThan(s.blades[1].xM);
        expect(s.blades[0].vxMps).toBeLessThan(0);
        expect(s.blades[1].vxMps).toBeGreaterThan(0);
        expect(events.filter((e) => e.type === "contact")).toHaveLength(1);
        expect(s.blades[0].contacts).toBe(1);
        expect(s.blades[0].lastImpulseNs).toBeGreaterThan(0);
      } finally {
        e.dispose();
      }
    },
  );
  it("does not turn resting overlaps into repeated contacts", () => {
    const e = createMatch(
      resting({
        builds: [STARTER, STARTER],
        initial: [
          { xM: -0.03, zM: 0, vxMps: 0, vzMps: 0 },
          { xM: 0.03, zM: 0, vxMps: 0, vzMps: 0 },
        ],
      }),
    );
    try {
      for (let n = 0; n < 60; n++) e.step(dt, {});
      expect(e.drainEvents().filter((e) => e.type === "contact")).toHaveLength(
        0,
      );
    } finally {
      e.dispose();
    }
  });
  it("requires full physical exit through a gap and bounces from a closed rim at high speed", () => {
    const gap = -Math.PI / 2 + 0.09,
      wall = -0.4;
    const make = (angle: number) =>
      createMatch(
        resting({
          initial: [
            {
              xM: Math.cos(angle) * 0.78,
              zM: Math.sin(angle) * 0.78,
              vxMps: Math.cos(angle) * 10,
              vzMps: Math.sin(angle) * 10,
            },
            { xM: 0, zM: 0, vxMps: 0, vzMps: 0 },
          ],
        }),
      );
    const out = make(gap),
      inside = make(wall);
    try {
      out.step(dt, {});
      expect(out.snapshot().blades[0].active).toBe(true);
      for (let n = 0; n < 4; n++) {
        out.step(dt, {});
        inside.step(dt, {});
      }
      expect(out.snapshot().blades[0].eliminatedBy).toBe("ring-out");
      expect(inside.snapshot().blades[0].active).toBe(true);
      expect(
        Math.hypot(
          inside.snapshot().blades[0].xM,
          inside.snapshot().blades[0].zM,
        ),
      ).toBeLessThan(0.94);
      expect(inside.drainEvents().some((e) => e.type === "wall-contact")).toBe(
        true,
      );
    } finally {
      out.dispose();
      inside.dispose();
    }
  });
  it("supports simultaneous spin-out draws, no resurrection, one result, and a deterministic timeout", () => {
    const e = createMatch(
      resting({ initial: [{ spinEnergyJ: 0 }, { spinEnergyJ: 0 }] }),
    );
    try {
      e.step(dt, {});
      expect(e.snapshot().result?.reason).toBe("draw");
      expect(e.snapshot().blades.every((s) => !s.active)).toBe(true);
      expect(e.drainEvents().filter((e) => e.type === "result")).toHaveLength(
        1,
      );
      const snap = e.snapshot();
      e.step(dt, { player: forward });
      expect(e.snapshot()).toEqual(snap);
      expect(e.drainEvents()).toEqual([]);
    } finally {
      e.dispose();
    }
    const t = createMatch(resting({ durationSeconds: 0.1 }));
    try {
      for (let i = 0; i < 10; i++) t.step(dt, {});
      expect(t.snapshot().result?.tick).toBe(6);
      expect(t.drainEvents().filter((e) => e.type === "result")).toHaveLength(
        1,
      );
    } finally {
      t.dispose();
    }
  });
  it("holds a low-RPM top for the specified spin-out delay", () => {
    const energy =
      0.5 * deriveBuild(STARTER).axialInertiaKgM2 * ((300 * Math.PI) / 30) ** 2;
    const e = createMatch(resting({ initial: [{ spinEnergyJ: energy, xM: 0, zM: 0, vxMps: 0, vzMps: 0 }, { xM: 0.6, zM: 0.2, vxMps: 0, vzMps: 0 }] }));
    try {
      for (let n = 0; n < 26; n++) e.step(dt, {});
      expect(e.snapshot().blades[0].active).toBe(true);
      e.step(dt, {});
      expect(e.snapshot().blades[0].eliminatedBy).toBe("spin-out");
    } finally {
      e.dispose();
    }
  });
});
