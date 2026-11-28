/* global process,fetch,AbortSignal,console */
import { readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
// Management credentials stay in process memory. Never included in the game environment or output.
let key = process.env.FLAGSMITH_API_KEY,
  scheme = process.env.FLAGSMITH_AUTH_SCHEME ?? "Api-Key";
const file = process.argv[2];
if (!key && file) {
  const text = readFileSync(file, "utf8");
  const get = (name) =>
    new RegExp("^" + name + "\\s*=\\s*[\"']?([^\\r\\n\"']+)", "m")
      .exec(text)?.[1]
      .trim();
  key = get("FLAGSMITH_API_KEY");
  scheme = get("FLAGSMITH_AUTH_SCHEME") ?? scheme;
}
if (!key) throw Error("A management credential is required.");
async function api(path, body) {
  const r = await fetch("https://api.flagsmith.com/api/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: scheme + " " + key,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw Error("Flagsmith request failed: " + r.status + " " + path);
  return r.json();
}
const project = await api("projects/56844/");
if (project.name !== "DIME" || project.organisation !== 42489)
  throw Error("Unexpected project scope.");
const org = await api("organisations/42489/");
if (org.name !== "DIME" || org.subscription?.plan !== "free")
  throw Error("Unexpected organisation or plan.");
const definitions = [
  {
    name: "market_roster_v2",
    values: ["balanced", "assault", "endurance"],
    weights: [33.33, 33.33, 33.34],
  },
  {
    name: "market_economy_v2",
    values: ["standard", "premium"],
    weights: [50, 50],
  },
  {
    name: "market_featured_v1",
    values: ["strike-v1", "fort-v1"],
    weights: [50, 50],
  },
];
const result = [];
const list = await api("projects/56844/features/");
const features = Array.isArray(list) ? list : list.results;
for (const d of definitions) {
  let feature = features.find((f) => f.name === d.name);
  if (!feature)
    feature = await api("projects/56844/features/", {
      name: d.name,
      type: "MULTIVARIATE",
      default_enabled: true,
      initial_value: d.values[0],
      description:
        "DIME market-v2 new-account assignment. Persisted on account creation; does not reshuffle existing players.",
      multivariate_options: d.values.map((value, i) => ({
        type: "unicode",
        string_value: value,
        default_percentage_allocation: d.weights[i],
      })),
    });
  result.push({
    name: d.name,
    id: feature.id,
    weights: Object.fromEntries(d.values.map((v, i) => [v, d.weights[i]])),
  });
}
if (!features.some((f) => f.name === "market_deals_enabled"))
  await api("projects/56844/features/", {
    name: "market_deals_enabled",
    type: "STANDARD",
    default_enabled: true,
    initial_value: "",
    description:
      "DIME live deals kill switch. Server checks within 30 seconds; does not alter owned items, saved prices or match rewards.",
  });
const environmentKey = /^VITE_FLAGSMITH_ENVIRONMENT_ID\s*=\s*["']?([^\r\n"']+)/m
  .exec(readFileSync(".env.local", "utf8"))?.[1]
  .trim();
if (!environmentKey) throw Error("Client environment ID missing.");
const samples = [];
for (let i = 0; i < 18; i++) {
  const response = await fetch(
    "https://edge.api.flagsmith.com/api/v1/identities/?identifier=" +
      randomUUID(),
    { headers: { "X-Environment-Key": environmentKey } },
  );
  if (!response.ok) throw Error("Identity evaluation failed.");
  const data = await response.json();
  const values = Object.fromEntries(
    data.flags
      .filter((f) =>
        ["market_roster_v2", "market_economy_v2", "ads_enabled"].includes(
          f.feature.name,
        ),
      )
      .map((f) => [
        f.feature.name,
        { enabled: f.enabled, value: f.feature_state_value },
      ]),
  );
  samples.push(values);
}
const evidence = {
  at: new Date().toISOString(),
  projectId: 56844,
  environmentId: 121614,
  features: result,
  traffic: "synthetic UUID probes, not players",
  samples,
};
writeFileSync(
  "docs/measurements/market-flagsmith-live.json",
  JSON.stringify(evidence, null, 2),
);
console.log(
  JSON.stringify({
    features: result,
    syntheticSamples: samples.length,
    rosters: [...new Set(samples.map((s) => s.market_roster_v2?.value))],
    economies: [...new Set(samples.map((s) => s.market_economy_v2?.value))],
    adsRemainOff: samples.every((s) => !s.ads_enabled?.enabled),
  }),
);
