import "../server/operator-env";
import { writeFileSync } from "node:fs";
const env = process.env.FLAGSMITH_ENVIRONMENT_ID!,
  headers = {
    Authorization:
      (process.env.FLAGSMITH_AUTH_SCHEME ?? "Api-Key") +
      " " +
      process.env.FLAGSMITH_MANAGEMENT_KEY,
    "Content-Type": "application/json",
  };
async function api(path: string, method = "GET") {
  const r = await fetch(
    "https://api.flagsmith.com/api/v1/environments/" + env + "/" + path,
    { method, headers, signal: AbortSignal.timeout(20000) },
  );
  if (r.status === 202) return { accepted: true };
  if (!r.ok) throw Error("Provider " + r.status + " " + path);
  return r.json();
}
const root = "experiments/2056/";
if (process.argv.includes("--refresh")) {
  for (const path of ["exposures/refresh/", "results/refresh/"])
    console.log(path, await api(root + path, "POST"));
}
const [experiment, exposures, results, warehouse] = await Promise.all([
  api(root),
  api(root + "exposures/"),
  api(root + "results/"),
  api("warehouse-connections/"),
]);
const e = {
  at: new Date().toISOString(),
  traffic: "Synthetic only",
  experiment,
  exposures,
  results,
  warehouse,
};
writeFileSync("public/native-provider.json", JSON.stringify(e, null, 2));
console.log(JSON.stringify(e));
