import "../server/operator-env";
import { createFlagsmithInstance } from "@flagsmith/flagsmith";
import { writeFileSync } from "node:fs";
const env = process.env.FLAGSMITH_ENVIRONMENT_ID!,
  key = process.env.FLAGSMITH_MANAGEMENT_KEY!,
  headers = {
    Authorization: (process.env.FLAGSMITH_AUTH_SCHEME ?? "Api-Key") + " " + key,
    "Content-Type": "application/json",
  };
async function api(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
) {
  const r = await fetch("https://api.flagsmith.com/api/v1/" + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const raw = await r.text();
  if (!r.headers.get("content-type")?.includes("json"))
    throw Error("Native API non-JSON " + r.status + " " + path);
  const d = JSON.parse(raw);
  if (!r.ok)
    throw Error(
      "Native setup " +
        path.split("/").slice(-2).join("/") +
        " " +
        r.status +
        " " +
        JSON.stringify(d).slice(0, 700),
    );
  return d;
}
const sent: { host: string; status: number }[] = [];
const client = createFlagsmithInstance();
await client.init({
  environmentID: env,
  identity: "dime-native-warehouse-smoke-v1",
  enableEvents: true,
  enableAnalytics: false,
  fetch: async (url: RequestInfo | URL, init?: RequestInit) => {
    const r = await fetch(url, { ...init, signal: AbortSignal.timeout(15000) });
    if (String(url).includes("events.api.flagsmith.com"))
      sent.push({ host: "events.api.flagsmith.com", status: r.status });
    return r;
  },
});
client.trackEvent("dime_warehouse_smoke", {
  value: 1,
  metadata: { traffic: "synthetic", purpose: "submission setup" },
});
await client.flushEvents();
await client.close(5000);
console.log(JSON.stringify({ ingestion: sent }));
const name = "dime_shop_entry_v1";
const data = await api("projects/56844/features/"),
  features = Array.isArray(data) ? data : data.results;
let feature = features.find((f: { name: string }) => f.name === name);
if (!feature)
  feature = await api("projects/56844/features/", {
    name,
    type: "MULTIVARIATE",
    default_enabled: true,
    initial_value: "control",
    description:
      "Synthetic-only DIME shop entry experiment. Control opens Blades; deals_first opens affordable Deals. Real player accounts are not enrolled.",
    multivariate_options: [
      {
        type: "unicode",
        string_value: "deals_first",
        key: "deals_first",
        default_percentage_allocation: 0,
      },
    ],
  });
for (const v of feature.multivariate_options) {
  if (!v.key) {
    await api(
      "projects/56844/features/" + feature.id + "/mv-options/" + v.id + "/",
      { ...v, feature: feature.id, key: v.string_value },
      "PATCH",
    );
    v.key = v.string_value;
  }
}
const root = "environments/" + env + "/";
let metrics = await api(root + "experiment-metrics/");
metrics = Array.isArray(metrics) ? metrics : metrics.results;
let metric = metrics.find(
  (m: { name: string }) => m.name === "DIME synthetic first purchase",
);
if (!metric)
  metric = await api(root + "experiment-metrics/", {
    name: "DIME synthetic first purchase",
    aggregation: "occurrence",
    direction: "up",
    definition: { version: 1, event: "dime_native_purchase" },
  });
let experiments = await api(root + "experiments/");
experiments = Array.isArray(experiments) ? experiments : experiments.results;
let experiment = experiments.find(
  (e: { name: string }) => e.name === "DIME synthetic shop entry",
);
if (!experiment)
  experiment = await api(root + "experiments/", {
    feature: feature.id,
    name: "DIME synthetic shop entry",
    hypothesis:
      "In a clearly synthetic fixed-wallet shop visit, showing an affordable combo first rather than a full blade will increase the first successful purchase occurrence because more modeled spending caps can cover its actual price. This is not a human preference claim.",
    metrics: [{ metric: metric.id, expected_direction: "increase" }],
    experiment_rollout: {
      enabled: true,
      rollout_percentage: 100,
      feature_state_value: { type: "string", value: "control" },
      multivariate_feature_state_values: [
        {
          multivariate_feature_option: feature.multivariate_options[0].id,
          percentage_allocation: 50,
        },
      ],
    },
  });
if (experiment.status === "created")
  experiment = await api(root + "experiments/" + experiment.id + "/start/", {});
writeFileSync(
  "docs/measurements/native-experiment-setup.json",
  JSON.stringify(
    {
      at: new Date().toISOString(),
      featureId: feature.id,
      metricId: metric.id,
      experimentId: experiment.id,
      status: experiment.status,
      ingestion: sent,
      traffic: "Synthetic only; separate identities from player accounts",
      event: "dime_native_purchase",
      warehouse: await api(root + "warehouse-connections/"),
    },
    null,
    2,
  ),
);
console.log(
  JSON.stringify({
    featureId: feature.id,
    metricId: metric.id,
    experimentId: experiment.id,
    status: experiment.status,
  }),
);
