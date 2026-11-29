import { createHash } from "node:crypto";
import "../server/operator-env";
import { createFlagsmithInstance } from "@flagsmith/flagsmith";
import {
  createMarketProfile,
  applyEconomyOperation,
} from "../src/domain/economy";
import { bladeQuote, offerQuote } from "../src/domain/market";
import { writeFileSync, existsSync } from "node:fs";
const output = "public/native-traffic.json";
if (existsSync(output))
  throw Error(
    "Evidence exists. Archive it and explicitly change the batch namespace before a new study. Replays must not inflate the native experiment.",
  );
const batch = "submission-v1",
  size = 360,
  records: unknown[] = [],
  statuses: number[] = [];
let next = 0;
await Promise.all(
  Array.from({ length: 6 }, async () => {
    while (next < size) {
      const i = next++,
        id = "dime-native-synth-" + batch + "-" + i,
        client = createFlagsmithInstance();
      try {
        await client.init({
          environmentID: process.env.FLAGSMITH_ENVIRONMENT_ID!,
          identity: id,
          enableEvents: true,
          enableAnalytics: false,
          cacheFlags: false,
          fetch: async (url: RequestInfo | URL, init?: RequestInit) => {
            const r = await fetch(url, {
              ...init,
              signal: AbortSignal.timeout(15000),
            });
            if (String(url).includes("events.api.flagsmith.com"))
              statuses.push(r.status);
            return r;
          },
        });
        const flag = client.getExperimentFlag("dime_shop_entry_v1");
        if (
          !flag?.experiment?.inExperiment ||
          !["control", "deals_first"].includes(String(flag.value))
        )
          throw Error("Identity not enrolled in expected experiment");
        const profile = createMarketProfile(
            id,
            "Synthetic visitor",
            new Date().toISOString(),
          ),
          treatment = flag.value === "deals_first",
          price = treatment
            ? offerQuote(profile, "strike-v1").cost
            : bladeQuote(profile, "needle").cost;
        const cap =
          200 +
          (parseInt(
            createHash("sha256")
              .update("budget-v1:" + i)
              .digest("hex")
              .slice(0, 8),
            16,
          ) %
            651);
        let purchased = false,
          spent = 0;
        if (price <= cap) {
          const result = applyEconomyOperation(
            profile,
            treatment
              ? { type: "purchase-offer", offerId: "strike-v1" }
              : { type: "purchase-blade", family: "needle" },
            "native-purchase-" + i,
            new Date().toISOString(),
          );
          purchased = true;
          spent = -result.delta;
          client.trackEvent("dime_native_purchase", {
            value: 1,
            metadata: {
              traffic: "synthetic",
              batch,
              credits: spent,
              model: "independent-budget-cap-v1",
            },
          });
        }
        await client.flushEvents();
        records.push({
          id,
          arm: flag.value,
          variant: flag.variant,
          experimentId: flag.experiment.id,
          cap,
          price,
          purchased,
          spent,
        });
      } finally {
        await client.close(5000);
      }
      if ((i + 1) % 60 === 0)
        console.log("Processed " + (i + 1) + " synthetic visits");
    }
  }),
);
const r = records as { arm: string; purchased: boolean; spent: number }[];
const report = {
  at: new Date().toISOString(),
  batch,
  size,
  traffic: "SYNTHETIC ONLY",
  model: "independent-budget-cap-v1",
  hypothesis:
    "Affordable Deals-first entry increases first purchase within this declared spending-cap model.",
  assumptions: [
    "One initial shop card inspected per visit. No browsing or human behavior inferred.",
    "Identical 700-credit wallet and starter inventory; cap drawn 200–850 independently of assignment.",
    "Control initial card: Needle full blade. Treatment initial card: STRIKE component combo.",
    "Only successful shared economy receipts produce conversion events. Real account wallets untouched.",
    "SDK event timestamps are actual send times; provider results are separate and may process later.",
  ],
  groups: ["control", "deals_first"].map((arm) => ({
    arm,
    exposed: r.filter((x) => x.arm === arm).length,
    buyers: r.filter((x) => x.arm === arm && x.purchased).length,
    spent: r.filter((x) => x.arm === arm).reduce((n, x) => n + x.spent, 0),
  })),
  ingestion: {
    requests: statuses.length,
    accepted: statuses.filter((s) => s === 202).length,
    other: statuses.filter((s) => s !== 202),
  },
  records,
};
writeFileSync(output, JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ...report, records: undefined }));
