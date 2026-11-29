import {
  STARTING_CREDITS,
  MARKET_PRICES,
  starterInventory,
  bladeQuote,
  ownsBuild,
  offerQuote,
} from "./market";
import { POWER_SPEC, upgradeBonus, baseBudget, familyBuild } from "./families";
import {
  CATALOGUE_VERSION,
  ELIGIBLE,
  PARTS,
  SLOTS,
  STARTER,
} from "./catalogue";
import type { BladeBuild, OwnedPart, Slot, Stat } from "./catalogue";
import { deriveBuild } from "./build";
import type { MatchConfig, MatchResult } from "../engine/contracts";
import { TUNING } from "../engine/tuning";
export const ECONOMY_VERSION = 1;
export const PRICES: Readonly<Record<string, number>> = Object.freeze({
  pulse: 100,
  surge: 180,
  reserve: 220,
  plain: 100,
  fang: 120,
  halo: 140,
  basic: 100,
  orbit: 130,
  dense: 150,
  seed: 100,
  anchor: 120,
  bastion: 180,
  pin: 100,
  rush: 100,
  glide: 120,
  ...Object.fromEntries(POWER_SPEC.parts.map((p) => [p.id, p.priceCredits])),
});
export const UPGRADE_COSTS = [40, 80, 140, 220] as const;
export interface WalletTransaction {
  id: string;
  at: string;
  delta: number;
  balance: number;
  reason:
    | "sandbox-grant"
    | "starter-grant"
    | "purchase"
    | "upgrade"
    | "mastery"
    | "match-reward";
  reference: string;
}
export interface EconomyEvent {
  id: string;
  at: string;
  type:
    | "offer-purchased"
    | "blade-purchased"
    | "blade-equipped"
    | "starter-selected"
    | "core-mastered"
    | "profile-created"
    | "part-purchased"
    | "stat-upgraded"
    | "part-equipped"
    | "match-started"
    | "match-completed";
  profileId: string;
  offerId?: string;
  familyId?: string;
  partIds?: string[];
  partId?: string;
  stat?: Stat;
  level?: number;
  matchId?: string;
  credits?: number;
  build?: BladeBuild;
  result?: MatchResult;
}
export interface RegisteredMatch {
  id: string;
  mode: "career";
  config: MatchConfig;
  completed?: MatchResult;
  reward?: number;
}
export interface LocalProfile {
  marketClaims?: string[];
  marketCohort?: {
    version: "market-v2";
    roster: "balanced" | "assault" | "endurance";
    economy: "standard" | "premium";
    source: "flagsmith" | "preview" | "fallback";
    focus: "ring_first" | "disc_first" | "balanced";
    featuredOffer?: "strike-v1" | "fort-v1";
    featuredSource?: "flagsmith" | "fallback";
    focusSource?: "flagsmith" | "fallback";
    adPolicy?: "none"|"menu_return"|"post_win"|"post_match";
    adSource?: "flagsmith" | "fallback";
  };
  marketVersion?: 2;
  archived?: boolean;
  sandboxCredits?: boolean;
  starterFamily?: string;
  version: 1;
  id: string;
  name: string;
  createdAt: string;
  revision: number;
  balance: number;
  inventory: Record<string, OwnedPart>;
  equipped: Record<Slot, string>;
  ledger: WalletTransaction[];
  events: EconomyEvent[];
  receipts: Record<string, { fingerprint: string; delta: number }>;
  matches: Record<string, RegisteredMatch>;
}
export type EconomyOperation =
  | { type: "purchase-offer"; offerId: string }
  | { type: "purchase-blade"; family: string }
  | { type: "equip-build"; build: BladeBuild }
  | { type: "enable-sandbox" }
  | { type: "claim-family"; family: string }
  | { type: "mastery"; partId: string; expectedLevel?: number }
  | { type: "purchase"; partId: string }
  | { type: "upgrade"; partId: string; stat: Stat; expectedLevel?: number }
  | { type: "equip"; partId: string; slot: Slot }
  | {
      type: "register-match";
      matchId: string;
      mode: "career";
      config: MatchConfig;
    }
  | { type: "reward"; matchId: string; result: MatchResult };
export function ownedBuild(profile: LocalProfile): BladeBuild {
  const build = Object.fromEntries(
    SLOTS.map((slot) => [slot, profile.inventory[profile.equipped[slot]]]),
  ) as BladeBuild;
  deriveBuild(build);
  return structuredClone(build);
}
export function createLocalProfile(
  id: string,
  name: string,
  at: string,
): LocalProfile {
  if (!id || id.length > 100 || !name.trim() || name.trim().length > 24)
    throw new Error("Use a profile name of 1–24 characters.");
  const inventory = Object.fromEntries(
    Object.values(STARTER).map((p) => [p.definitionId, structuredClone(p)]),
  );
  return {
    version: 1,
    id,
    name: name.trim(),
    createdAt: at,
    revision: 0,
    balance: 300,
    inventory,
    equipped: Object.fromEntries(
      SLOTS.map((s) => [s, STARTER[s].definitionId]),
    ) as Record<Slot, string>,
    ledger: [
      {
        id: `${id}:starter`,
        at,
        delta: 300,
        balance: 300,
        reason: "starter-grant",
        reference: id,
      },
    ],
    events: [
      {
        id: `${id}:created`,
        at,
        type: "profile-created",
        profileId: id,
        credits: 300,
      },
    ],
    receipts: {},
    matches: {},
  };
}
export function createMarketProfile(
  id: string,
  name: string,
  at: string,
): LocalProfile {
  const profile = createLocalProfile(id, name, at),
    build = familyBuild("razor");
  profile.marketVersion = 2;
  profile.balance = STARTING_CREDITS;
  profile.inventory = starterInventory();
  profile.equipped = Object.fromEntries(
    SLOTS.map((s) => [s, build[s].definitionId]),
  ) as Record<Slot, string>;
  profile.ledger[0].delta = profile.ledger[0].balance = STARTING_CREDITS;
  profile.events[0].credits = STARTING_CREDITS;
  return profile;
}
export function marketPrice(profile: LocalProfile, id: string) {
  return profile.marketVersion === 2
    ? Math.round(
        ((MARKET_PRICES[id] ?? PRICES[id]) *
          (profile.marketCohort?.economy === "premium" ? 1.1 : 1)) /
          5,
      ) * 5
    : PRICES[id];
}
export function forgeLevel(profile: LocalProfile) {
  const xp = Object.values(profile.matches)
    .filter((m) => m.completed && m.completed.reason !== "disconnect")
    .reduce(
      (n, m) => n + 20 + (m.completed!.winnerId === "player" ? 10 : 0),
      0,
    );
  return { xp, level: POWER_SPEC.forges.filter((f) => xp >= f.xp).length || 1 };
}
export function upgradePreview(
  profile: LocalProfile,
  partId: string,
  stat: Stat,
) {
  const p = PARTS[partId],
    owned = profile.inventory[partId];
  if (!p || !owned) throw new Error("Own this component before upgrading it.");
  if (!ELIGIBLE[p.slot].includes(stat))
    throw new Error("This attribute is not supported on this component.");
  const level = owned.statLevels[stat] ?? 1;
  const modern = partId.includes("-"),
    cap = modern ? 10 : 5;
  if (level >= cap) throw new Error(`This attribute is already L${cap}.`);
  if (
    modern &&
    !profile.sandboxCredits &&
    level >= POWER_SPEC.forges[forgeLevel(profile).level - 1].statCap
  )
    throw new Error("Raise your Forge level by completing battles.");
  if (modern) {
    const before =
        (p.modifiers[stat] ?? 0) + 10 + upgradeBonus(p.slot, stat, level),
      after =
        (p.modifiers[stat] ?? 0) + 10 + upgradeBonus(p.slot, stat, level + 1);
    return {
      level,
      nextLevel: level + 1,
      cost: POWER_SPEC.upgradeCosts[level - 1],
      increase: after - before,
      massKg: p.massKg,
      before,
      after,
    };
  }
  return {
    level,
    nextLevel: level + 1,
    cost: UPGRADE_COSTS[level - 1],
    increase: p.upgradeSteps[stat]!,
    massKg: p.massKg,
    before: (p.modifiers[stat] ?? 0) + p.upgradeSteps[stat]! * (level - 1),
    after: (p.modifiers[stat] ?? 0) + p.upgradeSteps[stat]! * level,
  };
}
/** Pure reducer. The repository serializes read/reduce/write in one IndexedDB transaction.
 * Trusted local demo: a production backend must independently verify match results. */
export function applyEconomyOperation(
  source: LocalProfile,
  operation: EconomyOperation,
  operationId: string,
  at: string,
) {
  if (!operationId || operationId.length > 120)
    throw new Error("Invalid transaction ID.");
  if (source.version !== ECONOMY_VERSION)
    throw new Error("Unsupported profile version.");
  const canonical = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(canonical)
      : value && typeof value === "object"
        ? Object.fromEntries(
            Object.entries(value)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([key, v]) => [key, canonical(v)]),
          )
        : value;
  const fingerprint = JSON.stringify(canonical(operation));
  const previous = source.receipts[operationId];
  if (previous) {
    if (previous.fingerprint !== fingerprint)
      throw new Error(
        "Transaction ID was already used for a different request.",
      );
    return { profile: source, delta: previous.delta, duplicate: true };
  }
  const profile = structuredClone(source);
  const event = (e: Omit<EconomyEvent, "id" | "at" | "profileId">) =>
    profile.events.push({
      id: `${profile.id}:${operationId}:event`,
      at,
      profileId: profile.id,
      ...e,
    });
  let delta = 0;
  let reason: WalletTransaction["reason"] = "purchase";
  let reference = "";
  if (operation.type === "purchase-offer") {
    if (profile.marketVersion !== 2) throw Error("Market update required.");
    const q = offerQuote(profile, operation.offerId);
    if (q.claimed) throw Error("Offer already claimed.");
    if (q.owned) throw Error("These parts are already owned.");
    delta = -q.cost;
    reference = operation.offerId;
    for (const id of q.missing)
      profile.inventory[id] = { definitionId: id, statLevels: {} };
    profile.marketClaims ??= [];
    profile.marketClaims.push(operation.offerId);
    event({
      type: "offer-purchased",
      offerId: operation.offerId,
      partIds: q.missing,
      credits: q.cost,
    });
  } else if (operation.type === "purchase-blade") {
    if (profile.marketVersion !== 2)
      throw new Error("Market save update required.");
    const quote = bladeQuote(profile, operation.family);
    if (quote.owned) throw new Error("Blade already owned.");
    delta = -quote.cost;
    reference = operation.family;
    for (const id of quote.missing)
      profile.inventory[id] = { definitionId: id, statLevels: {} };
    event({
      type: "blade-purchased",
      familyId: operation.family,
      partIds: quote.missing,
      credits: quote.cost,
    });
  } else if (operation.type === "equip-build") {
    deriveBuild(operation.build);
    if (!ownsBuild(profile, operation.build))
      throw new Error("Buy this equipment first.");
    const authoritative = Object.fromEntries(
      SLOTS.map((s) => [s, profile.inventory[operation.build[s].definitionId]]),
    ) as BladeBuild;
    if (baseBudget(authoritative) > 444)
      throw new Error("Assembly exceeds power budget.");
    for (const slot of SLOTS)
      profile.equipped[slot] = operation.build[slot].definitionId;
    event({ type: "blade-equipped", build: ownedBuild(profile) });
  } else if (operation.type === "enable-sandbox") {
    if (profile.marketVersion === 2)
      throw new Error("Unlimited credits are disabled for progression.");
    profile.sandboxCredits = true;
    delta = 1000000000 - profile.balance;
    reason = "sandbox-grant";
    reference = "owner-local-testing";
    for (const part of Object.values(PARTS))
      profile.inventory[part.id] ??= { definitionId: part.id, statLevels: {} };
  } else if (operation.type === "claim-family") {
    if (profile.marketVersion === 2)
      throw new Error("Starter blades are already in your garage.");
    if (profile.starterFamily) throw new Error("Starter already selected.");
    if (!["razor", "gyro", "viper"].includes(operation.family))
      throw new Error("Choose a starter family.");
    const build = familyBuild(operation.family);
    for (const slot of SLOTS) {
      const part = build[slot];
      profile.inventory[part.definitionId] ??= part;
      profile.equipped[slot] = part.definitionId;
    }
    profile.starterFamily = operation.family;
    event({ type: "starter-selected", build: ownedBuild(profile) });
  } else if (operation.type === "mastery") {
    const part = profile.inventory[operation.partId],
      definition = PARTS[operation.partId];
    if (!part || definition.slot !== "core" || !definition.id.includes("-"))
      throw new Error("Choose an owned family core.");
    const level = part.mastery ?? 1;
    if (
      operation.expectedLevel !== undefined &&
      operation.expectedLevel !== level
    )
      throw new Error("Core changed in another tab.");
    if (
      level >= 5 ||
      (!profile.sandboxCredits &&
        level >= POWER_SPEC.forges[forgeLevel(profile).level - 1].masteryCap)
    )
      throw new Error("Raise your Forge to improve mastery.");
    delta = -POWER_SPEC.masteryCosts[level - 1];
    reason = "mastery";
    reference = operation.partId;
    part.mastery = level + 1;
    event({
      type: "core-mastered",
      partId: operation.partId,
      level: level + 1,
    });
  } else if (operation.type === "purchase") {
    const p = PARTS[operation.partId];
    if (!p || !Number.isSafeInteger(PRICES[p.id]))
      throw new Error("Unknown catalogue component.");
    if (profile.inventory[p.id])
      throw new Error("This component is already owned.");
    const designed = POWER_SPEC.parts.find((x) => x.id === p.id);
    if (
      designed &&
      profile.marketVersion !== 2 &&
      !profile.sandboxCredits &&
      forgeLevel(profile).level < designed.unlockForge
    )
      throw new Error("Unlock at Forge " + designed.unlockForge);
    delta = -marketPrice(profile, p.id);
    reference = p.id;
    profile.inventory[p.id] = { definitionId: p.id, statLevels: {} };
    event({ type: "part-purchased", partId: p.id, credits: -delta });
  } else if (operation.type === "upgrade") {
    const preview = upgradePreview(profile, operation.partId, operation.stat);
    if (
      operation.expectedLevel !== undefined &&
      operation.expectedLevel !== preview.level
    )
      throw new Error(
        "This attribute changed in another tab. Refresh the upgrade preview.",
      );
    delta = -preview.cost;
    reason = "upgrade";
    reference = `${operation.partId}:${operation.stat}:L${preview.nextLevel}`;
    profile.inventory[operation.partId].statLevels[operation.stat] =
      preview.nextLevel;
    event({
      type: "stat-upgraded",
      partId: operation.partId,
      stat: operation.stat,
      level: preview.nextLevel,
      credits: -delta,
    });
  } else if (operation.type === "equip") {
    const p = PARTS[operation.partId];
    if (
      !p ||
      !profile.inventory[p.id] ||
      p.slot !== operation.slot ||
      !SLOTS.includes(operation.slot)
    )
      throw new Error("Equip an owned component in its matching slot.");
    profile.equipped[operation.slot] = p.id;
    event({ type: "part-equipped", partId: p.id, build: ownedBuild(profile) });
  } else if (operation.type === "register-match") {
    if (operation.mode !== "career")
      throw new Error("Practice is excluded from progression.");
    if (!operation.matchId || profile.matches[operation.matchId])
      throw new Error("Match ID already exists.");
    const config = operation.config;
    if (
      config.initial ||
      config.durationSeconds !== undefined ||
      config.catalogueVersion !== CATALOGUE_VERSION ||
      config.tuningVersion !== TUNING.version ||
      !Number.isInteger(config.seed) ||
      config.seed < 0 ||
      config.seed > 0xffffffff ||
      ![2, 4].includes(config.builds.length)
    )
      throw new Error("Invalid career match configuration.");
    config.builds.forEach(deriveBuild);
    if (config.engineVersion === "3d-1" && baseBudget(config.builds[0]) > 444)
      throw new Error("Assembly exceeds power budget.");
    if (
      config.launches &&
      (config.launches.length !== config.builds.length ||
        config.launches.some(
          (l) =>
            !Number.isFinite(l.power) ||
            l.power < 0.25 ||
            l.power > 1 ||
            !Number.isFinite(l.aimRad),
        ))
    )
      throw new Error("Invalid launch configuration.");
    if (
      JSON.stringify(config.builds[0]) !== JSON.stringify(ownedBuild(profile))
    )
      throw new Error("Use the currently owned and equipped build.");
    profile.matches[operation.matchId] = {
      id: operation.matchId,
      mode: "career",
      config: structuredClone(config),
    };
    event({
      type: "match-started",
      matchId: operation.matchId,
      build: ownedBuild(profile),
    });
  } else if (operation.type === "reward") {
    const match = profile.matches[operation.matchId],
      result = operation.result;
    if (!match || match.mode !== "career")
      throw new Error(
        "No eligible career match. Practice and replay do not earn rewards.",
      );
    if (
      !result ||
      !Number.isInteger(result.tick) ||
      result.tick < 1 ||
      result.tick > 5400 ||
      !["spin-out", "ring-out", "burst", "timeout", "draw"].includes(
        result.reason,
      ) ||
      (result.winnerId !== null &&
        ![
          "player",
          "rival",
          ...(match.config.builds.length === 4 ? ["blade-3", "blade-4"] : []),
        ].includes(result.winnerId))
    )
      throw new Error("Invalid local match result.");
    if (
      (result.winnerId === null) !== (result.reason === "draw") ||
      (result.reason === "timeout" && result.tick !== 5400)
    )
      throw new Error("Inconsistent local result.");
    if (match.completed) {
      if (JSON.stringify(match.completed) !== JSON.stringify(result))
        throw new Error("This match already has a different recorded result.");
      return { profile: source, delta: 0, duplicate: true };
    }
    const today = profile.events.filter(
      (e) =>
        e.type === "match-completed" && e.at.slice(0, 10) === at.slice(0, 10),
    ).length;
    delta =
      match.config.engineVersion === "3d-1"
        ? 60 + (result.winnerId === "player" ? 30 : 0) + (today < 3 ? 30 : 0)
        : 15 + (result.winnerId === "player" ? 25 : 0);
    reason = "match-reward";
    reference = operation.matchId;
    match.completed = structuredClone(result);
    match.reward = delta;
    event({
      type: "match-completed",
      matchId: match.id,
      credits: delta,
      result,
      build: match.config.builds[0],
    });
  } else throw new Error("Unknown economy operation.");
  if (
    !Number.isSafeInteger(profile.balance + delta) ||
    profile.balance + delta < 0
  )
    throw new Error("Not enough credits.");
  if (profile.sandboxCredits && operation.type !== "enable-sandbox") delta = 0;
  profile.balance += delta;
  if (delta)
    profile.ledger.push({
      id: `${profile.id}:${operationId}`,
      at,
      delta,
      balance: profile.balance,
      reason,
      reference,
    });
  profile.receipts[operationId] = { fingerprint, delta };
  profile.revision++;
  ownedBuild(profile);
  return { profile, delta, duplicate: false };
}
