import { FAMILY_PARTS } from "./families";
/** SI units internally. Definitions are immutable; levels belong to owned parts. */
export const CATALOGUE_VERSION = "0.10.0";
export const SLOTS = ["core", "ring", "disc", "hub", "tip"] as const;
export type Slot = (typeof SLOTS)[number];
export const STATS = [
  "attack",
  "defense",
  "stamina",
  "endurance",
  "stability",
  "aerodynamics",
  "grip",
] as const;
export type Stat = (typeof STATS)[number];
export type StatLevels = Partial<Record<Stat, number>>;
export const ELIGIBLE: Readonly<Record<Slot, readonly Stat[]>> = {
  core: ["stamina", "endurance", "stability"],
  ring: ["attack", "defense", "endurance", "aerodynamics"],
  disc: ["defense", "stamina", "stability"],
  hub: ["endurance", "stability", "defense"],
  tip: ["grip", "stamina", "stability"],
};
export const SLOT_NAMES: Record<Slot, string> = {
  core: "Discharge Core",
  ring: "Strike Ring",
  disc: "Weight Disc",
  hub: "Hub / Lock",
  tip: "Drive Tip",
};
export interface CoreSpec {
  capacityJ: number;
  powerW: number;
  efficiency: number;
  coolingPerSecond: number;
}
export interface ComponentDefinition {
  id: string;
  name: string;
  slot: Slot;
  massKg: number;
  radiusM: number;
  axialInertiaKgM2: number;
  comHeightM: number;
  modifiers: Partial<Record<Stat, number>>;
  upgradeSteps: Partial<Record<Stat, number>>;
  coreSpec?: CoreSpec;
  visual: { color: string; accent: string; profile: "round" | "fang" | "halo" };
  description: string;
}
export interface OwnedPart {
  definitionId: string;
  statLevels: StatLevels;
  mastery?: number;
}
export type BladeBuild = Record<Slot, OwnedPart>;
const steps = (slot: Slot): Partial<Record<Stat, number>> =>
  Object.fromEntries(ELIGIBLE[slot].map((stat) => [stat, 3]));
const part = (
  p: Omit<ComponentDefinition, "upgradeSteps">,
): ComponentDefinition => ({ ...p, upgradeSteps: steps(p.slot) });
export const CATALOGUE: readonly ComponentDefinition[] = [
  part({ id: "reserve", name: "Reserve", slot: "core", massKg: 0.008,
    radiusM: 0.0105, axialInertiaKgM2: 0.0000004, comHeightM: 0.027,
    modifiers: { stamina: 7, grip: -7, endurance: -3 }, coreSpec: { capacityJ: 6, powerW: 1.8,
      efficiency: 0.6, coolingPerSecond: 0.032 },
    visual: { color: "#66ac63", accent: "#e4f5b7", profile: "halo" },
    description: "Larger reserve; lower conversion efficiency, slower delivery and heavier handling." }),
  part({ id: "halo", name: "Halo", slot: "ring", massKg: 0.015,
    radiusM: 0.032, axialInertiaKgM2: 0.0000108, comHeightM: 0.022,
    modifiers: { defense: 12, attack: -9, aerodynamics: 5 },
    visual: { color: "#48a48b", accent: "#dcf0c3", profile: "halo" },
    description: "Smooth defensive guard; less aggressive contact." }),
  part({ id: "dense", name: "Dense", slot: "disc", massKg: 0.024,
    radiusM: 0.026, axialInertiaKgM2: 0.0000102, comHeightM: 0.012,
    modifiers: { attack: 5, defense: 6, grip: -7, aerodynamics: -9 },
    visual: { color: "#9b83bd", accent: "#e4d8f7", profile: "halo" },
    description: "Compact heavy disc resists displacement; slower acceleration." }),
  part({ id: "bastion", name: "Bastion", slot: "hub", massKg: 0.008,
    radiusM: 0.018, axialInertiaKgM2: 0.000001, comHeightM: 0.02,
    modifiers: { endurance: 15, defense: 4, stability: -8, stamina: -6 },
    visual: { color: "#bd794e", accent: "#ffe0b0", profile: "halo" },
    description: "Reinforced tall lock; greater tolerance with added mass and tilt." }),
  part({ id: "glide", name: "Glide", slot: "tip", massKg: 0.0025,
    radiusM: 0.006, axialInertiaKgM2: 0.00000005, comHeightM: 0.007,
    modifiers: { stamina: 7, grip: -15, stability: -6, attack: -4 },
    visual: { color: "#739cd3", accent: "#e4f0ff", profile: "halo" },
    description: "Rounded low-friction tip; long spin, weaker steering." }),
  part({
    id: "pulse",
    name: "Pulse",
    slot: "core",
    massKg: 0.006,
    radiusM: 0.009,
    axialInertiaKgM2: 0.00000024,
    comHeightM: 0.026,
    modifiers: {},
    coreSpec: {
      capacityJ: 4,
      powerW: 3,
      efficiency: 0.8,
      coolingPerSecond: 0.035,
    },
    visual: { color: "#ffba3b", accent: "#fff3c6", profile: "round" },
    description: "Balanced energy delivery. Starter core.",
  }),
  part({
    id: "surge",
    name: "Surge",
    slot: "core",
    massKg: 0.0055,
    radiusM: 0.009,
    axialInertiaKgM2: 0.00000023,
    comHeightM: 0.026,
    modifiers: { attack: 4, stamina: -5, stability: -8 },
    coreSpec: {
      capacityJ: 3.6,
      powerW: 6,
      efficiency: 0.7,
      coolingPerSecond: 0.035,
    },
    visual: { color: "#e95c44", accent: "#ffe1c0", profile: "fang" },
    description: "Faster delivery, lower capacity and efficiency.",
  }),
  part({
    id: "plain",
    name: "Plain",
    slot: "ring",
    massKg: 0.014,
    radiusM: 0.0315,
    axialInertiaKgM2: 0.0000098,
    comHeightM: 0.022,
    modifiers: {},
    visual: { color: "#315bd6", accent: "#b9cffb", profile: "round" },
    description: "A balanced six-lobe contact profile.",
  }),
  part({
    id: "fang",
    name: "Fang",
    slot: "ring",
    massKg: 0.0145,
    radiusM: 0.0325,
    axialInertiaKgM2: 0.0000103,
    comHeightM: 0.022,
    modifiers: { attack: 14, aerodynamics: -10, defense: -6 },
    visual: { color: "#f06c41", accent: "#ffcf80", profile: "fang" },
    description:
      "Aggressive four-lobe contact. Stronger strikes trade aerodynamics and defense for attack, with greater self-stress.",
  }),
  part({
    id: "basic",
    name: "Basic",
    slot: "disc",
    massKg: 0.017,
    radiusM: 0.029,
    axialInertiaKgM2: 0.000009,
    comHeightM: 0.014,
    modifiers: {},
    visual: { color: "#96afce", accent: "#d9e6f0", profile: "round" },
    description: "A fixed-mass, broad lower weight disc.",
  }),
  part({
    id: "orbit",
    name: "Orbit",
    slot: "disc",
    massKg: 0.018,
    radiusM: 0.0305,
    axialInertiaKgM2: 0.000012,
    comHeightM: 0.014,
    modifiers: { stability: 3, stamina: 5, attack: -4, defense: -3 },
    visual: { color: "#dac39b", accent: "#fff1cc", profile: "fang" },
    description: "More mass toward the rim. Inertia is separate from RPM.",
  }),
  part({
    id: "seed",
    name: "Seed",
    slot: "hub",
    massKg: 0.005,
    radiusM: 0.016,
    axialInertiaKgM2: 0.0000006,
    comHeightM: 0.019,
    modifiers: {},
    visual: { color: "#f0f0df", accent: "#ffffff", profile: "round" },
    description: "Compact starter structural chassis.",
  }),
  part({
    id: "anchor",
    name: "Anchor",
    slot: "hub",
    massKg: 0.006,
    radiusM: 0.017,
    axialInertiaKgM2: 0.00000075,
    comHeightM: 0.018,
    modifiers: { stability: 12, endurance: -4, attack: -2 },
    visual: { color: "#415b66", accent: "#a9ced3", profile: "fang" },
    description: "A heavier, stable chassis.",
  }),
  part({
    id: "pin",
    name: "Pin",
    slot: "tip",
    massKg: 0.003,
    radiusM: 0.007,
    axialInertiaKgM2: 0.00000007,
    comHeightM: 0.006,
    modifiers: {},
    visual: { color: "#e3a33d", accent: "#ffe4a0", profile: "round" },
    description: "A simple balanced tip.",
  }),
  part({
    id: "rush",
    name: "Rush",
    slot: "tip",
    massKg: 0.0035,
    radiusM: 0.008,
    axialInertiaKgM2: 0.00000009,
    comHeightM: 0.005,
    modifiers: { grip: 14, attack: 3, stamina: -10, stability: -4 },
    visual: { color: "#40877c", accent: "#b3e0d0", profile: "fang" },
    description: "A wider contact face. Higher grip with a stamina tradeoff.",
  }),
  ...FAMILY_PARTS,
];
export const PARTS = Object.fromEntries(
  CATALOGUE.map((p) => [p.id, p]),
) as Record<string, ComponentDefinition>;
export const STARTER: BladeBuild = makeBuild([
  "pulse",
  "plain",
  "basic",
  "seed",
  "pin",
]);
export const CHALLENGER: BladeBuild = makeBuild([
  "surge",
  "fang",
  "orbit",
  "anchor",
  "rush",
]);
export function makeBuild(ids: string[]): BladeBuild {
  return Object.fromEntries(
    SLOTS.map((slot, i) => [slot, { definitionId: ids[i], statLevels: {} }]),
  ) as BladeBuild;
}
export function validateDefinition(p: ComponentDefinition): void {
  if (!SLOTS.includes(p.slot)) throw new Error("Unknown slot");
  for (const v of [p.massKg, p.radiusM, p.axialInertiaKgM2, p.comHeightM])
    if (!Number.isFinite(v) || v <= 0)
      throw new Error("Invalid physical quantity");
  if (p.axialInertiaKgM2 > p.massKg * p.radiusM ** 2)
    throw new Error("Inertia exceeds enclosing radius bound");
  for (const [stat, value] of Object.entries(p.modifiers))
    if (!STATS.includes(stat as Stat) || !Number.isFinite(value))
      throw new Error("Invalid modifier");
  for (const stat of ELIGIBLE[p.slot])
    if (
      !Number.isFinite(p.upgradeSteps[stat]) ||
      (p.upgradeSteps[stat] ?? 0) <= 0
    )
      throw new Error("Missing positive upgrade step");
  for (const stat of Object.keys(p.upgradeSteps))
    if (!ELIGIBLE[p.slot].includes(stat as Stat))
      throw new Error("Unsupported upgrade");
  if (p.slot === "core") {
    const c = p.coreSpec;
    if (
      !c ||
      ![c.capacityJ, c.powerW, c.efficiency, c.coolingPerSecond].every(
        (v) => Number.isFinite(v) && v > 0,
      ) ||
      c.efficiency > 1
    )
      throw new Error("Invalid core");
  } else if (p.coreSpec) throw new Error("Core spec on non-core part");
}
CATALOGUE.forEach(validateDefinition);
export function enumerateBuilds(): BladeBuild[] {
  let recipes: string[][] = [[]];
  for (const slot of SLOTS)
    recipes = recipes.flatMap((recipe) => CATALOGUE.filter(p => p.slot === slot && !p.id.includes("-")).map(p => [...recipe, p.id]));
  return recipes.map(makeBuild);
}
export const PRESETS: Record<string, BladeBuild> = {
  Balanced: STARTER,
  Attack: makeBuild(["surge", "fang", "basic", "seed", "rush"]),
  Tank: makeBuild(["pulse", "halo", "dense", "bastion", "pin"]),
  Stamina: makeBuild(["pulse", "halo", "orbit", "anchor", "glide"]),
  Nimble: makeBuild(["surge", "plain", "basic", "seed", "rush"]),
  Recovery: makeBuild(["reserve", "plain", "orbit", "anchor", "pin"]),
};
