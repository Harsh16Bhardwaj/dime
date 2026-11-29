import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  createMarketProfile,
  applyEconomyOperation,
} from "../src/domain/economy";
import { bladeQuote, offerQuote } from "../src/domain/market";
it("frozen native evidence replays real receipts and agrees with captured provider counts", () => {
  const traffic = JSON.parse(
    readFileSync("public/native-traffic.json", "utf8"),
  );
  const provider = JSON.parse(
    readFileSync("public/native-provider.json", "utf8"),
  );
  const variants = provider.results.results.payload.metrics[0].variants;
  expect(traffic.records).toHaveLength(360);
  expect(new Set(traffic.records.map((r: { id: string }) => r.id)).size).toBe(
    360,
  );
  for (const r of traffic.records) {
    const p = createMarketProfile(r.id, "Replay", traffic.at),
      t = r.arm === "deals_first",
      price = t
        ? offerQuote(p, "strike-v1").cost
        : bladeQuote(p, "needle").cost;
    expect(r.price).toBe(price);
    expect(r.purchased).toBe(r.cap >= price);
    if (r.purchased) {
      const op = t
          ? { type: "purchase-offer" as const, offerId: "strike-v1" }
          : { type: "purchase-blade" as const, family: "needle" },
        bought = applyEconomyOperation(p, op, "replay", traffic.at);
      expect(-bought.delta).toBe(r.spent);
      expect(bought.profile.balance).toBeGreaterThanOrEqual(0);
      expect(
        applyEconomyOperation(bought.profile, op, "replay", traffic.at)
          .duplicate,
      ).toBe(true);
    }
  }
  for (const g of traffic.groups) {
    expect(variants[g.arm].n).toBe(g.exposed);
    expect(variants[g.arm].sum).toBe(g.buyers);
  }
  expect(traffic.ingestion.accepted).toBe(traffic.ingestion.requests);
});
