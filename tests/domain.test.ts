import { describe, it, expect } from "vitest";
import {
  CATALOGUE,
  ELIGIBLE,
  SLOTS,
  STARTER,
  CHALLENGER,
  validateDefinition,
  PARTS,
} from "../src/domain/catalogue";
import { deriveBuild, coefficients } from "../src/domain/build";
import { rpmFromEnergy } from "../src/engine/tuning";
describe("catalogue physical contract", () => {
  it("validates every part, covers all five slots, and defines two valid assemblies", () => {
    CATALOGUE.forEach((p) => expect(() => validateDefinition(p)).not.toThrow());
    expect(new Set(CATALOGUE.map((p) => p.slot))).toEqual(new Set(SLOTS));
    for (const build of [STARTER, CHALLENGER]) {
      const d = deriveBuild(build);
      expect(d.massKg).toBeGreaterThanOrEqual(0.03);
      expect(d.massKg).toBeLessThanOrEqual(0.075);
      expect(d.axialInertiaKgM2).toBeGreaterThan(0);
    }
  });
  it.each([NaN, Infinity, 0, -1])(
    "rejects invalid mass and inertia %s",
    (value) => {
      expect(() =>
        validateDefinition({ ...CATALOGUE[0], massKg: value }),
      ).toThrow();
      expect(() =>
        validateDefinition({ ...CATALOGUE[0], axialInertiaKgM2: value }),
      ).toThrow();
    },
  );
  it("rejects impossible inertia, missing cores and invalid efficiencies", () => {
    expect(() =>
      validateDefinition({ ...CATALOGUE[0], axialInertiaKgM2: 1 }),
    ).toThrow();
    expect(() =>
      validateDefinition({ ...CATALOGUE[0], coreSpec: undefined }),
    ).toThrow();
    expect(() =>
      validateDefinition({
        ...CATALOGUE[0],
        coreSpec: {
          capacityJ: 4,
          powerW: 3,
          efficiency: 1.1,
          coolingPerSecond: 0.035,
        },
      }),
    ).toThrow();
  });
  it("each eligible attribute changes independently without mutating weight, inertia or core specs", () => {
    const base = deriveBuild(STARTER);
    for (const slot of SLOTS)
      for (const stat of ELIGIBLE[slot]) {
        const build = structuredClone(STARTER);
        build[slot].statLevels[stat] = 5;
        const d = deriveBuild(build);
        expect(d.massKg).toBe(base.massKg);
        expect(d.axialInertiaKgM2).toBe(base.axialInertiaKgM2);
        expect(d.core).toEqual(base.core);
        for (const key of Object.keys(
          base.ratings,
        ) as (keyof typeof base.ratings)[])
          expect(d.ratings[key]).toBe(
            base.ratings[key] + (key === stat ? 12 : 0),
          );
      }
  });
  it("rejects wrong slots, unsupported upgrades, fractional levels and caps", () => {
    const b = structuredClone(STARTER);
    b.ring.definitionId = "pulse";
    expect(() => deriveBuild(b)).toThrow();
    for (const level of [0, 6, NaN, 1.5]) {
      const b = structuredClone(STARTER);
      b.tip.statLevels.grip = level;
      expect(() => deriveBuild(b)).toThrow();
    }
    const c = structuredClone(STARTER);
    c.tip.statLevels.attack = 2;
    expect(() => deriveBuild(c)).toThrow();
  });
  it("starter quantities sum from components, with positive bounded coefficient outputs", () => {
    const d = deriveBuild(STARTER);
    expect(d.massKg).toBeCloseTo(0.045);
    expect(d.axialInertiaKgM2).toBeCloseTo(
      Object.values(STARTER).reduce(
        (s, p) => s + PARTS[p.definitionId].axialInertiaKgM2,
        0,
      ),
      12,
    );
    for (const v of Object.values(coefficients(d.ratings)))
      expect(v).toBeGreaterThan(0);
    expect(coefficients(d.ratings).defense).toBeLessThan(1);
  });
});
describe("rotational unit conversion foundation", () => {
  it("matches the design reference without fabricating a live RPM", () => {
    expect(rpmFromEnergy(8.5, 0.00002)).toBeCloseTo(8804, 0);
    expect(rpmFromEnergy(0, 0.00002)).toBe(0);
  });
  it("rejects nonfinite energy and zero inertia", () => {
    expect(() => rpmFromEnergy(NaN, 1)).toThrow();
    expect(() => rpmFromEnergy(1, 0)).toThrow();
  });
});
