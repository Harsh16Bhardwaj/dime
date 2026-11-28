import spec from "../../design/power-system-v2/catalogue.json" with { type: "json" };
import type { BladeBuild, ComponentDefinition, Slot, Stat } from "./catalogue";

export const POWER_SPEC = spec;
export const FAMILIES = spec.families;
export type FamilyId =
  | "bulwark"
  | "monolith"
  | "gyro"
  | "needle"
  | "razor"
  | "hammer"
  | "viper"
  | "vector"
  | "aurora"
  | "titan"
  | "wraith"
  | "comet";
export const FAMILY_COLORS: Record<string, [string, string]> = {
  aurora: ["#175c86", "#b4f5ff"],
  titan: ["#4b525d", "#dfad68"],
  wraith: ["#493b78", "#d3c9ff"],
  comet: ["#b34225", "#7affdf"],
  bulwark: ["#1854ad", "#e6ab38"],
  monolith: ["#b75d24", "#ffb22d"],
  gyro: ["#ded8bd", "#00bdc9"],
  needle: ["#175f47", "#a9e63c"],
  razor: ["#9c2432", "#ff792b"],
  hammer: ["#dc920e", "#ffe3a2"],
  viper: ["#7432a2", "#e673ed"],
  vector: ["#096e7b", "#c6f4e9"],
};
const legacy: Record<string, FamilyId> = {
  pulse: "vector",
  surge: "razor",
  reserve: "gyro",
  plain: "vector",
  fang: "razor",
  halo: "bulwark",
  basic: "vector",
  orbit: "gyro",
  dense: "hammer",
  seed: "vector",
  anchor: "bulwark",
  bastion: "monolith",
  pin: "needle",
  rush: "viper",
  glide: "gyro",
};
export function familyOf(id: string): FamilyId {
  return (
    id.includes("-") ? id.split("-")[0] : (legacy[id] ?? "vector")
  ) as FamilyId;
}
export function familyBuild(id: string): BladeBuild {
  return Object.fromEntries(
    spec.slots.map((s) => [s, { definitionId: `${id}-${s}`, statLevels: {} }]),
  ) as BladeBuild;
}
export function powerFor(build: BladeBuild) {
  return FAMILIES.find((f) => f.id === familyOf(build.core.definitionId))!;
}
/** Axisymmetric collision envelopes share the model's tier heights and radii. Millimetres. */
const shapes: Record<FamilyId, Record<Slot, [number, number, number]>> = {
  aurora: {
    tip: [4, 4, 8],
    hub: [16, 14, 12],
    disc: [40, 13, 5],
    ring: [30, 23, 12],
    core: [15, 29, 6],
  },
  titan: {
    tip: [8, 4, 8],
    hub: [25, 15, 16],
    disc: [35, 11, 6],
    ring: [41, 25, 16],
    core: [17, 33, 6],
  },
  wraith: {
    tip: [3, 5, 10],
    hub: [12, 14, 12],
    disc: [23, 14, 4],
    ring: [29, 23, 10],
    core: [13, 28, 5],
  },
  comet: {
    tip: [7, 4, 8],
    hub: [18, 14, 14],
    disc: [29, 12, 6],
    ring: [38, 25, 16],
    core: [15, 33, 6],
  },
  bulwark: {
    tip: [4, 3, 6],
    hub: [16, 11, 10],
    disc: [32, 8, 4],
    ring: [39, 19, 12],
    core: [16, 25, 6],
  },
  monolith: {
    tip: [7, 5, 10],
    hub: [25, 23, 24],
    disc: [29, 14, 6],
    ring: [34, 34, 17],
    core: [16, 42, 6],
  },
  gyro: {
    tip: [3, 4, 8],
    hub: [15, 14, 12],
    disc: [42, 13, 5],
    ring: [27, 23, 12],
    core: [14, 29, 6],
  },
  needle: {
    tip: [2, 7, 14],
    hub: [9, 22, 20],
    disc: [17, 28, 4],
    ring: [26, 37, 13],
    core: [12, 43, 6],
  },
  razor: {
    tip: [7, 3, 6],
    hub: [18, 11, 10],
    disc: [27, 8, 4],
    ring: [35, 18, 12],
    core: [15, 24, 6],
  },
  hammer: {
    tip: [7, 5, 10],
    hub: [24, 21, 22],
    disc: [31, 13, 7],
    ring: [36, 31, 16],
    core: [16, 39, 6],
  },
  viper: {
    tip: [9, 5, 10],
    hub: [12, 12, 8],
    disc: [24, 11, 3],
    ring: [28, 18, 10],
    core: [13, 22, 6],
  },
  vector: {
    tip: [5, 4, 8],
    hub: [20, 18, 16],
    disc: [33, 13, 6],
    ring: [34, 27, 12],
    core: [15, 33, 6],
  },
};
export function componentShape(id: string, slot: Slot) {
  const [r, y, h] = shapes[familyOf(id)][slot];
  return { radius: r / 1000, y: y / 1000, height: h / 1000 };
}
export function upgradeBonus(slot: Slot, stat: Stat, level: number) {
  const j = spec.stats.indexOf(stat),
    eligible = spec.slots.filter((s) =>
      (spec.eligible[s as Slot] as string[]).includes(stat),
    );
  const total = eligible.reduce(
      (n, s) => n + spec.weightsMilli[s as Slot][j],
      0,
    ),
    target = spec.levelGrowthMilli[level - 1];
  const rows = eligible.map((s, i) => {
    const v = (target * spec.weightsMilli[s as Slot][j]) / total;
    return { s, i, n: Math.floor(v), f: v % 1 };
  });
  let left = target - rows.reduce((n, r) => n + r.n, 0);
  for (const row of [...rows].sort((a, b) => b.f - a.f || a.i - b.i)) {
    if (left <= 0) break;
    row.n++;
    left--;
  }
  return (rows.find((r) => r.s === slot)?.n ?? 0) / 1000;
}
export const FAMILY_PARTS: ComponentDefinition[] = spec.parts.map((p) => {
  const slot = p.slot as Slot,
    f = FAMILIES.find((f) => f.id === p.family)!,
    g = componentShape(p.id, slot),
    m = p.massTargetG / 1000;
  return {
    id: p.id,
    name: f.name,
    slot,
    massKg: m,
    radiusM: g.radius,
    comHeightM: g.y,
    axialInertiaKgM2: m * g.radius * g.radius * (slot === "disc" ? 0.78 : 0.5),
    modifiers: Object.fromEntries(
      spec.stats.map((s) => [
        s,
        p.baseContributionMilli[s as Stat] / 1000 - 10,
      ]),
    ),
    upgradeSteps: Object.fromEntries(
      spec.eligible[slot].map((s) => [s, upgradeBonus(slot, s as Stat, 2)]),
    ),
    ...(slot === "core"
      ? {
          coreSpec: {
            capacityJ: f.coreJ,
            powerW: f.power.costJ / (f.power.durationMs / 1000),
            efficiency:
              f.power.parameter === "mechanicalEfficiency"
                ? f.power.values[0]
                : 0.01,
            coolingPerSecond: 0.035,
          },
        }
      : {}),
    visual: {
      color: FAMILY_COLORS[f.id][0],
      accent: FAMILY_COLORS[f.id][1],
      profile: f.id === "razor" ? "fang" : "round",
    },
    description: `${f.role}. ${f.weakness}`,
  };
});
export function baseBudget(build: BladeBuild) {
  return (
    spec.slots.reduce((n, s) => {
      const p = spec.parts.find((p) => p.id === build[s as Slot].definitionId);
      return (
        n +
        (p
          ? Object.values(p.baseContributionMilli).reduce((a, b) => a + b, 0)
          : 84000)
      );
    }, 0) / 1000
  );
}
export function isNewBuild(build: BladeBuild) {
  return spec.slots.every((s) => build[s as Slot].definitionId.includes("-"));
}
/** Socket positions adapt to the selected neighbours. Full-family silhouettes stay unchanged. */
export function assemblyShapes(build: BladeBuild) {
  const slots = ["tip", "hub", "disc", "ring", "core"] as const,
    original = Object.fromEntries(
      slots.map((s) => [s, componentShape(build[s].definitionId, s)]),
    ) as Record<Slot, ReturnType<typeof componentShape>>;
  if (
    slots.some((s) => !build[s].definitionId.includes("-")) ||
    new Set(slots.map((s) => familyOf(build[s].definitionId))).size === 1
  )
    return original;
  const reference = (slot: Slot, other: Slot) =>
      componentShape(`${familyOf(build[slot].definitionId)}-${other}`, other),
    result = structuredClone(original),
    tipTop = result.tip.y + result.tip.height / 2;
  const hubTip = reference("hub", "tip"),
    hubBase = original.hub.y - original.hub.height / 2,
    hubGap = hubBase - (hubTip.y + hubTip.height / 2);
  result.hub.y = tipTop + hubGap + result.hub.height / 2;
  const discHub = reference("disc", "hub"),
    discFraction =
      (original.disc.y - (discHub.y - discHub.height / 2)) / discHub.height;
  result.disc.y =
    result.hub.y - result.hub.height / 2 + discFraction * result.hub.height;
  const ringHub = reference("ring", "hub"),
    ringGap =
      original.ring.y -
      original.ring.height / 2 -
      (ringHub.y + ringHub.height / 2);
  result.ring.y =
    result.hub.y + result.hub.height / 2 + ringGap + result.ring.height / 2;
  const coreRing = reference("core", "ring"),
    coreGap =
      original.core.y -
      original.core.height / 2 -
      (coreRing.y + coreRing.height / 2);
  result.core.y =
    result.ring.y + result.ring.height / 2 + coreGap + result.core.height / 2;
  return result;
}
