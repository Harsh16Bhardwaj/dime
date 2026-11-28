import { familyBuild, FAMILIES } from "./families";
import { SLOTS } from "./catalogue";
import type { BladeBuild } from "./catalogue";
import type { LocalProfile } from "./economy";
export const MARKET_VERSION = 2;
export const STARTING_CREDITS = 700;
export const STARTER_FAMILIES = ["razor", "gyro", "viper"] as const;
export const MARKET_FAMILIES = [
  "razor",
  "gyro",
  "viper",
  "needle",
  "hammer",
  "monolith",
  "bulwark",
  "vector",
  "aurora",
  "titan",
  "wraith",
  "comet",
] as const;
const multipliers: Record<string, number> = {
  razor: 1,
  gyro: 1,
  viper: 1,
  needle: 1,
  hammer: 1.5,
  monolith: 1.75,
  bulwark: 2.5,
  vector: 3,
  aurora: 1.6,
  titan: 2,
  wraith: 1.5,
  comet: 1.8,
};
export const MARKET_PRICES = Object.fromEntries(
  MARKET_FAMILIES.flatMap((f) =>
    SLOTS.map((s, i) => [
      `${f}-${s}`,
      Math.round(([180, 160, 140, 120, 100][i] * multipliers[f]) / 5) * 5,
    ]),
  ),
);
export function bladeQuote(profile: LocalProfile, family: string) {
  if (!FAMILIES.some((f) => f.id === family)) throw Error("Unknown blade.");
  const build = familyBuild(family),
    missing = SLOTS.filter(
      (s) => !profile.inventory[build[s].definitionId],
    ).map((s) => build[s].definitionId);
  return {
    build,
    missing,
    cost: missing.reduce(
      (n, id) =>
        n +
        Math.round(
          (MARKET_PRICES[id] *
            (profile.marketCohort?.economy === "premium" ? 1.1 : 1)) /
            5,
        ) *
          5,
      0,
    ),
    owned: missing.length === 0,
  };
}
export function ownsBuild(profile: LocalProfile, build: BladeBuild) {
  return SLOTS.every((s) => !!profile.inventory[build[s].definitionId]);
}
export function ownedFamilies(profile: LocalProfile) {
  return MARKET_FAMILIES.filter((f) => bladeQuote(profile, f).owned);
}
export function starterInventory() {
  return Object.fromEntries(
    STARTER_FAMILIES.flatMap((f) =>
      Object.values(familyBuild(f)).map((p) => [p.definitionId, p]),
    ),
  );
}
export const MARKET_OFFERS = [
  {
    id: "strike-v1",
    name: "STRIKE",
    discount: 15,
    parts: ["needle-ring", "hammer-disc", "razor-core"],
    families: ["needle", "hammer"],
    kind: "parts",
  },
  {
    id: "duo-v1",
    name: "DUO",
    discount: 10,
    parts: ["needle", "hammer"].flatMap((f) => SLOTS.map((s) => f + "-" + s)),
    families: ["needle", "hammer"],
    kind: "blades",
  },
  {
    id: "fort-v1",
    name: "FORT",
    discount: 12,
    parts: ["bulwark-core", "bulwark-ring", "bulwark-hub"],
    families: ["bulwark"],
    kind: "parts",
  },
  {
    id: "elite-v1",
    name: "ELITE",
    discount: 10,
    parts: ["vector-core", "bulwark-disc", "vector-tip"],
    families: ["vector", "bulwark"],
    kind: "parts",
  },
] as const;
export function offerQuote(profile: LocalProfile, id: string) {
  const offer = MARKET_OFFERS.find((o) => o.id === id);
  if (!offer) throw Error("Unknown offer.");
  const missing = offer.parts.filter((id) => !profile.inventory[id]),
    base = missing.reduce(
      (n, id) =>
        n +
        Math.round(
          (MARKET_PRICES[id] *
            (profile.marketCohort?.economy === "premium" ? 1.1 : 1)) /
            5,
        ) *
          5,
      0,
    ),
    cost = Math.floor((base * (100 - offer.discount)) / 100 / 5) * 5;
  return {
    offer,
    missing,
    base,
    cost,
    saved: base - cost,
    claimed: !!profile.marketClaims?.includes(id),
    owned: missing.length === 0,
  };
}
