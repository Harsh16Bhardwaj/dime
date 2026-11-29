import { writeFileSync, mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { runStudy } from "../server/study-runner";
import { simulateStudy } from "../server/study-simulator";
import { Store } from "../server/store";
const store = new Store(process.env.DATABASE_URL!);
await store.init();
try {
  const base = await runStudy(
    { seed: 42, size: 360, scenario: "neutral", mockAds: false },
    process.env.FLAGSMITH_ENVIRONMENT_ID,
  );
  const assignments = base.agents.map((a) => ({
    id: a.id,
    cohort: a.assignment,
  }));
  const spotlight = simulateStudy(
      { ...base.params, scenario: "spotlight", mockAds: false },
      assignments,
    ),
    budget = simulateStudy(
      { ...base.params, scenario: "budget", mockAds: false },
      assignments,
    );
  const ads = simulateStudy(
    { ...base.params, mockAds: true, adFriction: true },
    assignments,
  );
  const runs = [base, spotlight, budget, ads];
  mkdirSync("public", { recursive: true });
  mkdirSync("docs/measurements", { recursive: true });
  const index = [];
  for (const [i, report] of runs.entries()) {
    if (i) {
      report.id = randomUUID();
      report.flagSnapshot = base.flagSnapshot;
      report.assumptions.unshift(
        "Assignments pinned from live-evaluated neutral run " +
          base.id +
          "; this sensitivity replay does not re-evaluate the provider.",
      );
      report.integrity.repeatChecks = report.integrity.repeatPasses = 0;
    }
    const path =
      i === 0
        ? "/demo-study.json"
        : i === 3
          ? "/demo-study-ads.json"
          : "/demo-study-" + report.params.scenario + ".json";
    writeFileSync("public" + path, JSON.stringify(report));
    await store.run(
      "INSERT INTO dime.study_runs(id,actor,params,status,report,created) VALUES(?,?,?,'complete',?,?) ON CONFLICT(id) DO NOTHING",
      report.id,
      (process.env.DIME_OPERATOR_IDS ?? "").split(",")[0],
      JSON.stringify(report.params),
      JSON.stringify(report),
      Date.now(),
    );
    index.push({
      id: report.id,
      params: report.params,
      status: "complete",
      created: Date.now(),
      totals: report.totals,
      url: path,
    });
    console.log(
      JSON.stringify({
        scenario: report.params.scenario,
        agents: report.totals.agents,
        buyers: report.totals.buyers,
        laterByFocus: report.groups.focus.map((g) => ({
          arm: g.arm,
          buyers: g.laterBuyers,
          eligible: g.eligibleTwo,
        })),
        liveAssignments: report.integrity.liveAssignments,
        repeated: report.integrity.repeatPasses,
      }),
    );
  }
  writeFileSync("public/demo-studies.json", JSON.stringify(index));
  writeFileSync(
    "docs/measurements/submission-study-summary.json",
    JSON.stringify(
      {
        at: new Date().toISOString(),
        traffic: "synthetic",
        assignments:
          "Real Flagsmith evaluations; alternatives replay the pinned assignment set",
        runs: index,
      },
      null,
      2,
    ),
  );
} finally {
  await store.close();
}
