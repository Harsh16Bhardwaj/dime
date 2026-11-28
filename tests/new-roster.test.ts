import { beforeAll, it, expect } from "vitest";
import {
  FAMILIES,
  familyBuild,
  baseBudget,
  componentShape,
} from "../src/domain/families";
import { deriveBuild } from "../src/domain/build";
import { createComponentModel } from "../src/ui/BladeModel";
import { createDisc, discModifiers, discProc } from "../src/domain/discs";
import { CATALOGUE_VERSION, SLOTS } from "../src/domain/catalogue";
import { createMatch3D, initPhysics3D } from "../src/engine/physics3d";
import { TUNING } from "../src/engine/tuning";
beforeAll(initPhysics3D);
it("adds four distinct complete, affordable-budget assemblies with valid render/collision tiers", () => {
  expect(FAMILIES).toHaveLength(12);
  const sizes = new Set();
  for (const id of ["aurora", "titan", "wraith", "comet"]) {
    const b = familyBuild(id),
      d = deriveBuild(b);
    expect(baseBudget(b)).toBeCloseTo(420);
    expect(d.massKg).toBeGreaterThan(0.03);
    sizes.add(d.radiusM);
    for (const slot of SLOTS) {
      expect(componentShape(b[slot].definitionId, slot).radius).toBeGreaterThan(
        0,
      );
      const m = createComponentModel(b[slot].definitionId, slot);
      expect(m.children.length).toBeGreaterThan(0);
    }
    const e = createMatch3D({
      engineVersion: "3d-1",
      seed: 31,
      catalogueVersion: CATALOGUE_VERSION,
      tuningVersion: TUNING.version,
      builds: [b, familyBuild("razor")],
    });
    try {
      for (let i = 0; i < 180; i++)
        e.step(1 / 60, { player: { x: 0.2, z: 0, discharge: false } });
      const s = e.snapshot();
      expect(s.result).toBeNull();
      expect(s.blades.every((b) => Number.isFinite(b.rpm))).toBe(true);
    } finally {
      e.dispose();
    }
  }
  expect(sizes.size).toBeGreaterThanOrEqual(3);
});
it("new discs offer cooling, guarding, evasion and launch tradeoffs", () => {
  expect(discModifiers(createDisc(familyBuild("aurora")), true).cooling).toBe(
    12,
  );
  expect(
    discModifiers(createDisc(familyBuild("titan")), true).knockback,
  ).toBeLessThan(1);
  expect(
    discProc(createDisc(familyBuild("wraith")), true, "defend", "ring", 1).slip,
  ).toBeGreaterThan(0);
  expect(
    discProc(createDisc(familyBuild("comet")), true, "attack", "ring", 1).shove,
  ).toBeGreaterThan(0);
});
