import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { randomBytes, randomUUID } from "node:crypto";
import { Store } from "../server/store";
import { hashPassword } from "../server/auth";
import { createMarketProfile } from "../src/domain/economy";
import { assignCohort, applyCohort } from "../server/cohorts";
const raw = readFileSync("D:/ps5/.env", "utf8"),
  get = (name: string) =>
    new RegExp("^" + name + "\\s*=\\s*[\"']?([^\\r\\n\"']+)", "m")
      .exec(raw)?.[1]
      .trim(),
  key = get("FLAGSMITH_API_KEY"),
  scheme = get("FLAGSMITH_AUTH_SCHEME") ?? "Api-Key",
  environment = /^VITE_FLAGSMITH_ENVIRONMENT_ID\s*=\s*["']?([^\r\n"']+)/m
    .exec(readFileSync(".env.local", "utf8"))?.[1]
    .trim();
if (!key || !environment)
  throw Error("Existing Flagsmith credentials unavailable.");
const store = new Store(process.env.DATABASE_URL!);
await store.init();
try {
  mkdirSync(".data", { recursive: true });
  let credentials: { id: string; username: string; password: string };
  if (existsSync(".data/operator-access.json"))
    credentials = JSON.parse(
      readFileSync(".data/operator-access.json", "utf8"),
    );
  else {
    let username = "dime_operator";
    for (
      let i = 2;
      await store.one(
        "SELECT 1 FROM dime.users WHERE lower(username)=lower(?)",
        username,
      );
      i++
    )
      username = "dime_operator_" + i;
    const id = randomUUID(),
      password = randomBytes(24).toString("base64url"),
      at = new Date().toISOString(),
      profile = applyCohort(
        createMarketProfile(id, username, at),
        await assignCohort(id, environment),
      );
    await store.transaction(async () => {
      await store.run(
        "INSERT INTO dime.users VALUES(?,?,?,?,?)",
        id,
        username,
        id + "@internal.invalid",
        await hashPassword(password),
        at,
      );
      await store.run(
        "INSERT INTO dime.profiles(user_id,data) VALUES(?,?)",
        id,
        JSON.stringify(profile),
      );
    });
    credentials = { id, username, password };
    writeFileSync(".data/operator-access.json", JSON.stringify(credentials));
  }
  if (!(await store.user(credentials.id)))
    throw Error(
      "Stored operator no longer exists; resolve explicitly before recreating.",
    );
  writeFileSync(
    ".env.operator",
    "DIME_OPERATOR_IDS=" +
      credentials.id +
      "\nFLAGSMITH_MANAGEMENT_KEY=" +
      key +
      "\nFLAGSMITH_AUTH_SCHEME=" +
      scheme +
      "\nFLAGSMITH_ENVIRONMENT_ID=" +
      environment +
      "\n",
  );
  writeFileSync(
    ".data/operator-access.txt",
    "DIME OPERATOR — PRIVATE, DO NOT COMMIT OR SHARE IN A RECORDING\n\nDashboard: https://dime-kappa.vercel.app/#lab\nUsername: " +
      credentials.username +
      "\nPassword: " +
      credentials.password +
      "\n\nSign in through OPERATOR in the dashboard. This separate account uses a reserved internal email and receives authority through its immutable server-side user ID.\n",
  );
  const headers = {
    Authorization: scheme + " " + key,
    "Content-Type": "application/json",
  };
  const project = (await (
    await fetch("https://api.flagsmith.com/api/v1/projects/56844/", { headers })
  ).json()) as { name: string; organisation: number };
  if (project.name !== "DIME" || project.organisation !== 42489)
    throw Error("Unexpected project");
  const responseList = await fetch(
    "https://api.flagsmith.com/api/v1/projects/56844/features/",
    { headers },
  );
  if (!responseList.ok)
    throw Error("Feature read failed " + responseList.status);
  const data = (await responseList.json()) as
    { name: string }[] | { results: { name: string }[] };
  const list = Array.isArray(data) ? data : data.results;
  if (!list.some((f) => f.name === "dime_demo_probe")) {
    const response = await fetch(
      "https://api.flagsmith.com/api/v1/projects/56844/features/",
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          name: "dime_demo_probe",
          type: "STANDARD",
          default_enabled: false,
          initial_value: "",
          description:
            "DIME submission demo signal. No gameplay effect. Safe to toggle for a real management-API readback demonstration.",
        }),
      },
    );
    if (!response.ok) throw Error("Probe creation failed " + response.status);
  }
  console.log(
    "Separate operator created/configured; private login saved in .data/operator-access.txt. Demo probe ready.",
  );
} finally {
  await store.close();
}
