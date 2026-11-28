/* global fetch, AbortSignal, console */
import fs from "node:fs";
import { randomUUID } from "node:crypto";
const key = /^VITE_FLAGSMITH_ENVIRONMENT_ID\s*=\s*["']?([^\r\n"']+)/m
  .exec(fs.readFileSync(".env.local", "utf8"))?.[1]
  .trim();
if (!key) throw Error("Public Flagsmith environment ID missing");
async function evaluate(id) {
  const r = await fetch(
    "https://edge.api.flagsmith.com/api/v1/identities/?identifier=" + id,
    {
      headers: { "X-Environment-Key": key },
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!r.ok) throw Error("Flagsmith unavailable");
  const data = await r.json();
  return Object.fromEntries(
    data.flags
      .filter((f) =>
        [
          "market_roster_v2",
          "market_economy_v2",
          "ads_enabled",
          "market_featured_v1",
          "market_deals_enabled",
        ].includes(f.feature.name),
      )
      .map((f) => [
        f.feature.name,
        { enabled: f.enabled, value: f.feature_state_value },
      ]),
  );
}
const samples = [];
for (let i = 0; i < 24; i++) {
  const id = randomUUID(),
    a = await evaluate(id),
    b = await evaluate(id);
  if (JSON.stringify(a) !== JSON.stringify(b))
    throw Error("Unstable remote assignment");
  if (!a.market_roster_v2?.enabled || !a.market_economy_v2?.enabled)
    throw Error("Market flag disabled");
  if (a.ads_enabled?.enabled) throw Error("Ads unexpectedly enabled");
  samples.push(a);
}
if (samples.some((s) => !s.market_deals_enabled?.enabled))
  throw Error("Deals flag is not enabled");
const report = {
  at: new Date().toISOString(),
  traffic: "Synthetic opaque UUID probes; no emails or player identities",
  samples: samples.length,
  sticky: true,
  rosters: [...new Set(samples.map((s) => s.market_roster_v2.value))],
  economies: [...new Set(samples.map((s) => s.market_economy_v2.value))],
  featuredOffers: [...new Set(samples.map((s) => s.market_featured_v1.value))],
  dealsEnabled: true,
  adsEnabled: false,
};
if (
  report.rosters.length !== 3 ||
  report.economies.length !== 2 ||
  report.featuredOffers.length !== 2
)
  throw Error("Not all market arms returned");
fs.writeFileSync(
  "docs/measurements/flagsmith-0.9-validation.json",
  JSON.stringify(report, null, 2),
);
console.log(JSON.stringify(report));
