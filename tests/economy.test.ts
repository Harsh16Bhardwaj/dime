import { expect, it } from "vitest";
import { applyEconomyOperation, createLocalProfile, ownedBuild, upgradePreview } from "../src/domain/economy";
import type { EconomyOperation } from "../src/domain/economy";
import { CATALOGUE_VERSION, CHALLENGER, PARTS, STARTER } from "../src/domain/catalogue";
import { deriveBuild } from "../src/domain/build";
import { TUNING } from "../src/engine/tuning";
const at = "2026-11-27T15:30:00.000Z";
const initial = () => createLocalProfile("test-player", "Harsh", at);
const config = () => ({ seed: 42, catalogueVersion: CATALOGUE_VERSION, tuningVersion: TUNING.version, builds: [STARTER, CHALLENGER] });
it("treats reordered payload fields as the same retry", () => {
  const p = applyEconomyOperation(initial(), { type: "purchase", partId: "fang" }, "retry-id", at).profile;
  expect(applyEconomyOperation(p, { partId: "fang", type: "purchase" }, "retry-id", at).profile).toEqual(p);
});
it("rejects a stale upgrade preview before charging the next higher price", () => {
  const op: EconomyOperation = { type: "upgrade", partId: "plain", stat: "attack", expectedLevel: 1 };
  const p = applyEconomyOperation(initial(), op, "first-tab", at).profile;
  expect(p.balance).toBe(260);
  expect(() => applyEconomyOperation(p, op, "second-tab", at)).toThrow("another tab");
  expect(p.balance).toBe(260); expect(p.inventory.plain.statLevels.attack).toBe(2);
});
it("grants a starter inventory and exactly 300 credits with an immutable complete ledger", () => {
  const p = initial(); expect(p.balance).toBe(300); expect(Object.keys(p.inventory)).toHaveLength(5);
  expect(ownedBuild(p)).toEqual(STARTER); expect(p.ledger).toHaveLength(1);
  expect(p.ledger[0].id).toBe("test-player:starter");
  expect(() => createLocalProfile("x", " ", at)).toThrow();
  expect(() => createLocalProfile("x", "a".repeat(25), at)).toThrow();
});
it("purchases, equips and upgrades an individual attribute without changing other ratings or physical properties", () => {
  let p = initial();
  p = applyEconomyOperation(p, { type: "purchase", partId: "fang" }, "purchase-fang", at).profile;
  expect(p.balance).toBe(180); expect(p.equipped.ring).toBe("plain");
  p = applyEconomyOperation(p, { type: "equip", partId: "fang", slot: "ring" }, "equip-fang", at).profile;
  const before = deriveBuild(ownedBuild(p)), preview = upgradePreview(p, "fang", "attack");
  expect(preview).toMatchObject({ level: 1, nextLevel: 2, cost: 40, increase: 3, before: 14, after: 17 });
  p = applyEconomyOperation(p, { type: "upgrade", partId: "fang", stat: "attack" }, "attack2", at).profile;
  expect(p.balance).toBe(140);
  const after = deriveBuild(ownedBuild(p));
  expect(after.massKg).toBe(before.massKg); expect(after.axialInertiaKgM2).toBe(before.axialInertiaKgM2); expect(after.core).toEqual(before.core);
  expect(after.ratings).toEqual({ ...before.ratings, attack: before.ratings.attack + 3 });
  expect(p.inventory.fang.statLevels).toEqual({ attack: 2 });
  expect(PARTS.fang.modifiers.attack).toBe(14);
  p = applyEconomyOperation(p, { type: "upgrade", partId: "fang", stat: "defense" }, "defense2", at).profile;
  expect(p.inventory.fang.statLevels).toEqual({ attack: 2, defense: 2 });
  expect(p.ledger.reduce((sum, t) => sum + t.delta, 0)).toBe(p.balance);
});
it("makes retries idempotent, rejects reused request IDs with different payloads, and never spends below zero", () => {
  const original = initial(), operation: EconomyOperation = { type: "purchase", partId: "reserve" };
  const bought = applyEconomyOperation(original, operation, "request-1", at);
  expect(bought.profile.balance).toBe(80); expect(original.balance).toBe(300);
  const retry = applyEconomyOperation(bought.profile, operation, "request-1", at);
  expect(retry.profile).toEqual(bought.profile); expect(retry.duplicate).toBe(true);
  expect(() => applyEconomyOperation(bought.profile, { type: "purchase", partId: "fang" }, "request-1", at)).toThrow("different request");
  const unchanged = structuredClone(bought.profile);
  expect(() => applyEconomyOperation(bought.profile, { type: "purchase", partId: "surge" }, "request-2", at)).toThrow("Not enough credits");
  expect(bought.profile).toEqual(unchanged);
  expect(() => applyEconomyOperation(bought.profile, operation, "other-id", at)).toThrow("already owned");
});
it.each<EconomyOperation>([
  { type: "purchase", partId: "unknown" },
  { type: "equip", partId: "fang", slot: "ring" },
  { type: "equip", partId: "pulse", slot: "tip" },
  { type: "upgrade", partId: "surge", stat: "stamina" },
  { type: "upgrade", partId: "pin", stat: "attack" },
])("rejects illegal ownership, slot and stat operation $type", op => {
  const p = initial(), snapshot = structuredClone(p);
  expect(() => applyEconomyOperation(p, op, "invalid", at)).toThrow(); expect(p).toEqual(snapshot);
});
it("enforces escalating L2–5 costs and cap, with no whole-part level or core-stat upgrade", () => {
  let p = initial(); p.balance = 1000; // Explicit funded unit fixture; not a game grant.
  const costs = [40, 80, 140, 220];
  for (let n = 0; n < 4; n++) {
    expect(upgradePreview(p, "plain", "attack").cost).toBe(costs[n]);
    p = applyEconomyOperation(p, { type: "upgrade", partId: "plain", stat: "attack" }, "upgrade" + n, at).profile;
  }
  expect(p.balance).toBe(520); expect(p.inventory.plain.statLevels).toEqual({ attack: 5 });
  expect(() => upgradePreview(p, "plain", "attack")).toThrow("L5");
  expect(() => applyEconomyOperation(p, { type: "upgrade", partId: "pulse", stat: "capacityJ" } as unknown as EconomyOperation, "invalid-core", at)).toThrow();
});
it.each(["player", "rival", null] as const)("rewards a registered career match once for winner %s and excludes practice/replay", winnerId => {
  let p = initial();
  p = applyEconomyOperation(p, { type: "register-match", mode: "career", matchId: "match1", config: config() }, "start-match1", at).profile;
  const result = { winnerId, reason: winnerId === null ? "draw" as const : "spin-out" as const, tick: 600 };
  const op: EconomyOperation = { type: "reward", matchId: "match1", result };
  p = applyEconomyOperation(p, op, "reward-match1", at).profile;
  expect(p.balance).toBe(300 + (winnerId === "player" ? 40 : 15));
  expect(applyEconomyOperation(p, op, "retry-with-other-id", at).profile).toEqual(p);
  expect(applyEconomyOperation(p, op, "reward-match1", at).profile).toEqual(p);
  expect(p.events.filter(e => e.type === "match-completed")).toHaveLength(1);
  expect(() => applyEconomyOperation(p, { type: "reward", matchId: "unregistered-practice", result }, "practice-reward", at)).toThrow("No eligible");
  const practice = { type: "register-match", mode: "practice", matchId: "practice", config: config() };
  expect(() => applyEconomyOperation(p, practice as unknown as EconomyOperation, "practice", at)).toThrow("excluded");
});
it("rejects career fixtures, unowned builds, invalid results and mismatching repeated results", () => {
  const p = initial();
  expect(() => applyEconomyOperation(p, { type: "register-match", mode: "career", matchId: "bad", config: { ...config(), initial: [{ spinEnergyJ: 0 }] } }, "fixture", at)).toThrow();
  expect(() => applyEconomyOperation(p, { type: "register-match", mode: "career", matchId: "bad", config: { ...config(), builds: [CHALLENGER, STARTER] } }, "unowned", at)).toThrow();
  const registered = applyEconomyOperation(p, { type: "register-match", mode: "career", matchId: "match1", config: config() }, "start", at).profile;
  expect(() => applyEconomyOperation(registered, { type: "reward", matchId: "match1", result: { winnerId: "player", reason: "timeout", tick: 0 } }, "bad-result", at)).toThrow();
  const rewarded = applyEconomyOperation(registered, { type: "reward", matchId: "match1", result: { winnerId: "player", reason: "timeout", tick: 5400 } }, "reward", at).profile;
  expect(() => applyEconomyOperation(rewarded, { type: "reward", matchId: "match1", result: { winnerId: "rival", reason: "timeout", tick: 5400 } }, "different-result", at)).toThrow("different recorded");
});
