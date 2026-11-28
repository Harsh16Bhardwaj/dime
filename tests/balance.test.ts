import { beforeAll, expect, it } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import { CATALOGUE, CATALOGUE_VERSION, ELIGIBLE, SLOTS, STATS, STARTER, PRESETS, enumerateBuilds } from "../src/domain/catalogue";
import { deriveBuild } from "../src/domain/build";
import { initPhysics, createMatch } from "../src/engine/physics";
import { balanceConfig, isolatedMetrics, matchupMatrix } from "../src/engine/balance";
import { TUNING } from "../src/engine/tuning";
beforeAll(initPhysics);
it("validates all 243 legacy recipes and every independent eligible upgrade across all fifteen parts", () => {
  const builds = enumerateBuilds(); expect(builds).toHaveLength(243);
  for (const slot of SLOTS) expect(CATALOGUE.filter(p => p.slot === slot && !p.id.includes("-"))).toHaveLength(3);
  for (const b of builds) {
    const d = deriveBuild(b); expect(d.massKg).toBeGreaterThan(0.03); expect(d.massKg).toBeLessThan(0.075);
    for (const slot of SLOTS) for (const stat of ELIGIBLE[slot]) {
      const changed = structuredClone(b); changed[slot].statLevels[stat] = 5;
      const after = deriveBuild(changed);
      expect(after.massKg).toBe(d.massKg); expect(after.axialInertiaKgM2).toBe(d.axialInertiaKgM2);
      expect(after.core).toEqual(d.core);
      for (const s of STATS) expect(after.ratings[s]).toBe(d.ratings[s] + (s === stat ? 12 : 0));
    }
  }
});
it("measures physical sidegrades, contact, heat and a mirrored preset matchup sample", async () => {
  const metrics = Object.fromEntries(Object.entries(PRESETS).map(([name, build]) => [name, isolatedMetrics(build)]));
  const variants = Object.fromEntries(CATALOGUE.filter(p=>!p.id.includes("-")).map(p => {
    const b = structuredClone(STARTER); b[p.slot].definitionId = p.id;
    return [p.id, isolatedMetrics(b)];
  }));
  expect(variants.dense.acceleration).toBeLessThan(variants.basic.acceleration);
  expect(variants.orbit.launchRpm).toBeLessThan(variants.basic.launchRpm);
  expect(variants.glide.idleSeconds).toBeGreaterThan(variants.pin.idleSeconds);
  expect(variants.rush.acceleration).toBeGreaterThan(variants.pin.acceleration);
  expect(variants.rush.idleSeconds).toBeLessThan(variants.pin.idleSeconds);
  expect(variants.reserve.oneSecondTransferJ).toBeLessThan(variants.pulse.oneSecondTransferJ);
  expect(variants.surge.heatC).toBeGreaterThan(variants.pulse.heatC);
  const impacts = Object.fromEntries(CATALOGUE.filter(p=>!p.id.includes("-")).map(p => {
    const b = structuredClone(STARTER); b[p.slot].definitionId = p.id;
    const e = createMatch({ ...balanceConfig([b, STARTER]), initial: [
      { xM: -0.15, zM: 0, vxMps: 1, vzMps: 0 }, { xM: 0.15, zM: 0, vxMps: -1, vzMps: 0 }] });
    try {
      for (let tick = 0; tick < 12; tick++) e.step(1 / 60, {});
      const [a, enemy] = e.snapshot().blades;
      return [p.id, { dealt: enemy.impactDamage, received: a.impactDamage,
        contactLossJ: a.ledger.contactLossJ, reboundMps: Math.abs(a.vxMps), wobble: a.wobble }];
    } finally { e.dispose(); }
  }));
  expect(impacts.fang.dealt).toBeGreaterThan(impacts.plain.dealt);
  expect(impacts.halo.received).toBeLessThan(impacts.plain.received);
  expect(impacts.dense.reboundMps).toBeLessThan(impacts.basic.reboundMps);
  const start = performance.now(); const matrix = await matchupMatrix();
  const report = { generatedAt: new Date().toISOString(), catalogueVersion:CATALOGUE_VERSION,tuningVersion:TUNING.version,environment: { node: process.version, platform: process.platform },
    description: "Headless axial rigs and 60 deterministic bot fights; not player balance or browser FPS.",
    elapsedMatrixMs: performance.now() - start, metrics, variants, impacts, matrix };
  mkdirSync("docs/measurements", { recursive: true });
  writeFileSync("docs/measurements/sprint3.json", JSON.stringify(report, null, 2));
  expect(matrix.recipes.count).toBe(243); expect(matrix.cells).toHaveLength(15);
  for (const c of matrix.cells) expect(c.aWins + c.bWins + c.draws).toBe(c.matches);
}, 120000);
