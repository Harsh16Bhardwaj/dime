import { FOCUS, POLICIES } from "../src/domain/experiments";
import { hashIdentity } from "../src/domain/experiments";
import { starterInventory, MARKET_PRICES } from "../src/domain/market";
import { familyBuild } from "../src/domain/families";
import type { LocalProfile } from "../src/domain/economy";
import { SLOTS } from "../src/domain/catalogue";
export const ROSTERS = {
  balanced: ["razor", "gyro", "viper"],
  assault: ["razor", "hammer", "viper"],
  endurance: ["gyro", "needle", "monolith"],
} as const;
export interface Cohort {
  focusSource?:"flagsmith"|"fallback";
  adPolicy?:typeof POLICIES[number];
  adSource?:"flagsmith"|"fallback";
  version: "market-v2";
  roster: keyof typeof ROSTERS;
  economy: "standard" | "premium";
  source: "flagsmith" | "preview" | "fallback";
  focus: "ring_first" | "disc_first" | "balanced";
  featuredOffer?: "strike-v1" | "fort-v1";
  featuredSource?: "flagsmith" | "fallback";
}
export async function assignCohort(id: string, key?: string): Promise<Cohort> {
  const local: Cohort = {
    version: "market-v2",
    roster: (["balanced", "assault", "endurance"] as const)[
      hashIdentity("roster:" + id) % 3
    ],
    economy: hashIdentity("economy:" + id) % 2 ? "premium" : "standard",
    focus: "balanced",
    source: "preview",
  };
  if (!key) return local;
  try {
    const response = await fetch(
      "https://edge.api.flagsmith.com/api/v1/identities/?identifier=" +
        encodeURIComponent(id),
      {
        headers: { "X-Environment-Key": key },
        signal: AbortSignal.timeout(4000),
      },
    );
    if (!response.ok) throw Error("Provider unavailable");
    const data = (await response.json()) as {
      flags: {
        feature: { name: string };
        enabled: boolean;
        feature_state_value: unknown;
      }[];
    };
    const values = Object.fromEntries(
      data.flags
        .filter((f) => f.enabled)
        .map((f) => [f.feature.name, f.feature_state_value]),
    );
    const roster = values.market_roster_v2,
      economy = values.market_economy_v2;
    const valid =
      typeof roster === "string" &&
      Object.hasOwn(ROSTERS, roster) &&
      (economy === "standard" || economy === "premium");
    return {
      ...local,
      ...(valid
        ? {
            roster: roster as Cohort["roster"],
            economy: economy as Cohort["economy"],
            source: "flagsmith" as const,
          }
        : { source: "fallback" as const }),
      featuredSource: ["strike-v1", "fort-v1"].includes(
        String(values.market_featured_v1),
      )
        ? "flagsmith"
        : "fallback",
      featuredOffer:
        values.market_featured_v1 === "fort-v1" ? "fort-v1" : "strike-v1",
      focusSource:FOCUS.includes(values.onboarding_focus_v1 as typeof FOCUS[number])?'flagsmith':'fallback',
      adPolicy:POLICIES.includes(values.ad_policy_v1 as typeof POLICIES[number])?values.ad_policy_v1 as typeof POLICIES[number]:'none',
      adSource:POLICIES.includes(values.ad_policy_v1 as typeof POLICIES[number])?'flagsmith':'fallback',
      focus: ["ring_first", "disc_first", "balanced"].includes(
        String(values.onboarding_focus_v1),
      )
        ? (values.onboarding_focus_v1 as Cohort["focus"])
        : "balanced",
    };
  } catch {
    return { ...local, source: "fallback" };
  }
}
export function applyCohort(profile: LocalProfile, cohort: Cohort) {
  profile.marketCohort = cohort;
  profile.inventory = starterInventory();
  profile.inventory = Object.fromEntries(
    ROSTERS[cohort.roster].flatMap((f) =>
      Object.values(familyBuild(f)).map((p) => [p.definitionId, p]),
    ),
  );
  const build = familyBuild(ROSTERS[cohort.roster][0]);
  profile.equipped = Object.fromEntries(
    SLOTS.map((s) => [s, build[s].definitionId]),
  ) as LocalProfile["equipped"];
  profile.balance = cohort.economy === "premium" ? 770 : 700;
  profile.ledger[0].balance = profile.ledger[0].delta = profile.balance;
  profile.events[0].credits = profile.balance;
  return profile;
}
export const quotedPrices = (p: LocalProfile) =>
  Object.fromEntries(
    Object.keys(MARKET_PRICES).map((id) => [
      id,
      Math.round(
        (MARKET_PRICES[id] *
          (p.marketCohort?.economy === "premium" ? 1.1 : 1)) /
          5,
      ) * 5,
    ]),
  );
