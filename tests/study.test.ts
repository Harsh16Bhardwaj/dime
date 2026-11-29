import { it, expect } from "vitest";
import { simulateStudy, validateStudy } from "../server/study-simulator";
import { interval } from "../src/domain/study";
import type { Assignment } from "../src/domain/study";
const cohort = (focus: Assignment["focus"]): Assignment => ({
  version: "market-v2",
  roster: "balanced",
  economy: "standard",
  source: "flagsmith",
  focus,
  featuredOffer: "strike-v1",
  featuredSource: "flagsmith",
  focusSource: "flagsmith",
  adPolicy: "post_match",
  adSource: "flagsmith",
});
const agents = (focus: Assignment["focus"]) =>
  Array.from({ length: 120 }, (_, i) => ({
    id: "unit-agent-" + i,
    cohort: cohort(focus),
  }));
const p = { seed: 42, size: 120, scenario: "neutral" as const, mockAds: false };
it("replays choices exactly for a seed and invents no neutral focus effect", () => {
  const a = simulateStudy(p, agents("ring_first")),
    b = simulateStudy(p, agents("disc_first"));
  expect(a.agents.map((a) => a.actions)).toEqual(
    b.agents.map((a) => a.actions),
  );
  expect(a.totals).toEqual(b.totals);
  expect(a.traffic).toBe("synthetic");
  expect(a.integrity.walletsValid).toBe(true);
  expect(a.integrity.duplicateReceipts).toBeGreaterThan(0);
});
it("keeps denominators and wallets honest, with explicit modeled ad eligibility and maturity", () => {
  const a = simulateStudy(
    { ...p, mockAds: true, adFriction: true },
    agents("balanced"),
  );
  expect(a.totals.returned).toBeLessThanOrEqual(a.totals.mature);
  expect(a.totals.mature).toBeGreaterThan(0);
  expect(a.totals.mature).toBeLessThan(a.totals.agents);
  for (const g of a.groups.focus) {
    expect(g.laterBuyers).toBeLessThanOrEqual(g.eligibleTwo);
    expect(
      Object.values(g.firstSlots).reduce((n, x) => n + x, 0),
    ).toBeLessThanOrEqual(g.laterBuyers);
  }
  for (const x of a.agents) {
    expect(x.balance).toBeGreaterThanOrEqual(0);
    expect(x.adImpressions).toBeLessThanOrEqual(2);
    expect(
      Object.keys(x.experience.claims).some(
        (k) => k.endsWith(":m1") || k.endsWith(":m2"),
      ),
    ).toBe(false);
  }
  expect(a.totals.mockValueUsd).toBe((a.totals.impressions / 1000) * 2);
});
it("records sensitivity as an assumption change, rejects invalid run requests and avoids zero-denominator rates", () => {
  const a = simulateStudy(p, agents("ring_first")),
    b = simulateStudy({ ...p, scenario: "spotlight" }, agents("ring_first"));
  expect(a.agents.map((a) => a.actions)).not.toEqual(
    b.agents.map((a) => a.actions),
  );
  expect(a.assumptions.some((s) => s.includes("not people"))).toBe(true);
  expect(() => validateStudy({ ...p, size: 9999 })).toThrow();
  expect(() => validateStudy({ ...p, seed: NaN })).toThrow();
  expect(interval(0, 0)).toEqual({ value: null, low: null, high: null });
  expect(interval(1, 2).low).toBeLessThan(0.5);
  expect(interval(1, 2).high).toBeGreaterThan(0.5);
});
