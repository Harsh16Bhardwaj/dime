import { upgradeBonus, assemblyShapes, isNewBuild } from "./families";
import { ELIGIBLE, PARTS, SLOTS, STATS, validateDefinition } from "./catalogue";
import type { BladeBuild, CoreSpec, Stat } from "./catalogue";
export interface DerivedStats {
  massKg: number;
  axialInertiaKgM2: number;
  comHeightM: number;
  radiusM: number;
  ratings: Record<Stat, number>;
  core: CoreSpec;
  contactProfile: number;
  selfStress: number;
}
export function deriveBuild(build: BladeBuild): DerivedStats {
  const ratings = Object.fromEntries(STATS.map((stat) => [stat, 50])) as Record<
    Stat,
    number
  >;
  let massKg = 0,
    axialInertiaKgM2 = 0,
    weightedHeight = 0,
    radiusM = 0;
  for (const slot of SLOTS) {
    const owned = build[slot];
    const p = PARTS[owned?.definitionId];
    if (!p || p.slot !== slot) throw new Error(`Invalid ${slot} component`);
    validateDefinition(p);
    if (
      owned.mastery !== undefined &&
      (slot !== "core" ||
        !Number.isInteger(owned.mastery) ||
        owned.mastery < 1 ||
        owned.mastery > 5)
    )
      throw new Error("Invalid core mastery");
    for (const [stat, level] of Object.entries(owned.statLevels))
      if (
        !ELIGIBLE[slot].includes(stat as Stat) ||
        !Number.isInteger(level) ||
        level < 1 ||
        level > (p.id.includes("-") ? 10 : 5)
      )
        throw new Error("Invalid upgrade level");
    for (const stat of STATS)
      ratings[stat] +=
        (p.modifiers[stat] ?? 0) +
        (p.id.includes("-")
          ? upgradeBonus(slot, stat, owned.statLevels[stat] ?? 1)
          : (p.upgradeSteps[stat] ?? 0) * ((owned.statLevels[stat] ?? 1) - 1));
    massKg += p.massKg;
    axialInertiaKgM2 += p.axialInertiaKgM2;
    weightedHeight += p.comHeightM * p.massKg;
    radiusM = Math.max(radiusM, p.radiusM);
  }
  if (isNewBuild(build)) {
    const shapes = assemblyShapes(build);
    weightedHeight = SLOTS.reduce(
      (n, s) => n + PARTS[build[s].definitionId].massKg * shapes[s].y,
      0,
    );
  }
  for (const stat of STATS)
    ratings[stat] = Math.min(100, Math.max(0, ratings[stat]));
  return {
    massKg,
    axialInertiaKgM2,
    comHeightM: weightedHeight / massKg,
    radiusM,
    ratings,
    core: { ...PARTS[build.core.definitionId].coreSpec! },
    contactProfile:
      build.ring.definitionId === "fang"
        ? 1.2
        : build.ring.definitionId === "halo"
          ? 0.85
          : 1,
    selfStress:
      build.ring.definitionId === "fang"
        ? 1.3
        : build.ring.definitionId === "halo"
          ? 0.8
          : 1,
  };
}
/** Single authored rating mapping; measured rigs and matchup samples are in docs/measurements. */
export function coefficients(r: Record<Stat, number>) {
  return {
    attack: 0.6 + r.attack * 0.008,
    defense: 0.1 + r.defense * 0.005,
    bearingTorqueNm: 0.00018 - r.stamina * 0.0000012,
    quadraticDrag: 1.5e-10 - r.aerodynamics * 1e-12,
    maxIntegrity: 70 + r.endurance * 0.6,
    safeRpm: 9000 + r.endurance * 20,
    wobbleRecoveryPerSecond: 0.3 + r.stability * 0.008,
    gripFactor: 0.5 + r.grip * 0.01,
  };
}
