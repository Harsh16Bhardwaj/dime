import { CATALOGUE_VERSION, PRESETS, enumerateBuilds } from "../domain/catalogue";
import type { BladeBuild } from "../domain/catalogue";
import { deriveBuild } from "../domain/build";
import { createMatch } from "./physics";
import { botInput } from "./bots";
import { TUNING } from "./tuning";
import { passiveLoss } from "./energy";
import { thermalStep } from "./thermal";
import { discharge } from "./discharge";
import { rpmFromEnergy } from "./tuning";
export const balanceConfig = (builds: BladeBuild[], seed = 42) => ({
  builds, seed, catalogueVersion: CATALOGUE_VERSION, tuningVersion: TUNING.version,
});
export function isolatedMetrics(build: BladeBuild) {
  const d = deriveBuild(build);
  const config = balanceConfig([build, build]);
  const engine = createMatch(config);
  const s = engine.snapshot().blades[0];
  engine.dispose();
  let idleSeconds = 0;
  // Isolated axial rig: no translation/contacts, same passive and thermal equations.
  for (let tick = 0; tick < 10800; tick++) {
    const loss = Math.min(s.spinEnergyJ, passiveLoss(s.spinEnergyJ, d, TUNING.fixedDtSeconds)
      * (1 + s.wobble * 1.5 + Math.max(0, s.heatC - 55) * 0.003));
    s.spinEnergyJ -= loss;
    thermalStep(s, d, loss * 0.15, TUNING.fixedDtSeconds);
    s.rpm = rpmFromEnergy(s.spinEnergyJ, d.axialInertiaKgM2);
    s.spinOutSeconds = s.rpm < TUNING.spinOutRpm ? s.spinOutSeconds + 1 / 60 : 0;
    if (s.spinEnergyJ === 0 || s.spinOutSeconds + 1e-12 >= TUNING.spinOutDelaySeconds) {
      idleSeconds = (tick + 1) / 60; break;
    }
  }
  const launchRpm = rpmFromEnergy(6.885, d.axialInertiaKgM2);
  const drive = createMatch({ ...config, initial: [{ xM: 0, zM: 0, vxMps: 0, vzMps: 0 },
    { xM: 0.6, zM: 0.3, vxMps: 0, vzMps: 0 }] });
  let acceleration = 0, turnSpeed = 0;
  try {
    drive.step(1 / 60, { player: { x: 1, z: 0, discharge: false } });
    acceleration = drive.snapshot().blades[0].vxMps * 60;
    for (let tick = 1; tick < 30; tick++) drive.step(1 / 60, { player: { x: 1, z: 0, discharge: false } });
    for (let tick = 0; tick < 15; tick++) drive.step(1 / 60, { player: { x: 0, z: 1, discharge: false } });
    turnSpeed = drive.snapshot().blades[0].vzMps;
  } finally { drive.dispose(); }
  // Fixed low-energy transfer isolates power/efficiency/heat from collisions.
  s.spinEnergyJ = 1; s.integrity = s.maxIntegrity; s.heatC = 25; s.active = true;
  s.dischargeReady = 1; s.wobble = 0; s.thermalLatched = false; s.dischargeRest = 0.2;
  for (let tick = 0; tick < 60; tick++) {
    const old = s.ledger.couplingLossJ;
    discharge(s, d, true, 1 / 60);
    thermalStep(s, d, s.ledger.couplingLossJ - old, 1 / 60);
  }
  return { massG: d.massKg * 1000, inertia: d.axialInertiaKgM2, idleSeconds, launchRpm,
    acceleration, turnSpeed, oneSecondTransferJ: s.ledger.transferredJ, heatC: s.heatC,
    remainingChargeJ: s.chargeJ };
}
export function fight(a: BladeBuild, b: BladeBuild, seed: number) {
  const engine = createMatch(balanceConfig([a, b], seed));
  try {
    let s = engine.snapshot();
    while (!s.result) {
      engine.step(TUNING.fixedDtSeconds, { player: botInput(s, "player", seed), rival: botInput(s, "rival", seed) });
      s = engine.snapshot();
    }
    return { winner: s.result!.winnerId, reason: s.result!.reason, seconds: s.tick / 60,
      contacts: s.blades[0].contacts, peakRpm: s.blades.map(v => v.maxRpm),
      chargeUsed: s.blades.map(v => v.ledger.consumedChargeJ) };
  } finally { engine.dispose(); }
}
export function validateRecipes() {
  const builds = enumerateBuilds();
  const stats = builds.map(deriveBuild);
  return { count: builds.length, massG: [Math.min(...stats.map(s => s.massKg * 1000)),
    Math.max(...stats.map(s => s.massKg * 1000))],
    uniqueSignatures: new Set(stats.map(s => JSON.stringify(s))).size };
}
export async function matchupMatrix(seeds = [42, 137]) {
  const names = Object.keys(PRESETS);
  const cells: { a: string; b: string; aWins: number; bWins: number; draws: number; matches: number }[] = [];
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
    const cell = { a: names[i], b: names[j], aWins: 0, bWins: 0, draws: 0, matches: seeds.length * 2 };
    for (const seed of seeds) for (const mirrored of [false, true]) {
      const result = fight(PRESETS[mirrored ? cell.b : cell.a], PRESETS[mirrored ? cell.a : cell.b], seed);
      if (!result.winner) cell.draws++;
      else if ((result.winner === "player") !== mirrored) cell.aWins++; else cell.bWins++;
    }
    cells.push(cell);
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  return { recipes: validateRecipes(), seeds, cells };
}
