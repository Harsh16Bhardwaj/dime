import "./operator-env";
import { createHash, randomUUID } from "node:crypto";
import { assignCohort } from "./cohorts";
import { simulateStudy, validateStudy } from "./study-simulator";
import type { StudyParams } from "../src/domain/study";
import { FlagAdmin, fingerprint } from "./flag-admin";
export async function runStudy(input: StudyParams, environmentKey?: string) {
  const p = validateStudy(input),
    admin = new FlagAdmin();
  let before: Awaited<ReturnType<FlagAdmin["read"]>> = [];
  try {
    before = await admin.read();
  } catch {
    /* Missing management key does not mislabel evaluation fallback. */
  }
  const assignments: Awaited<ReturnType<typeof assignCohort>>[] = new Array(
    p.size,
  );
  const identifiers = Array.from(
    { length: p.size },
    (_, i) =>
      "dime-sim-v1-" +
      createHash("sha256")
        .update(p.seed + ":" + i)
        .digest("hex")
        .slice(0, 24),
  );
  let cursor = 0;
  const deadline = Date.now() + 60000;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (cursor < p.size) {
        const i = cursor++;
        assignments[i] =
          Date.now() < deadline
            ? await assignCohort(identifiers[i], environmentKey)
            : { ...(await assignCohort(identifiers[i])), source: "fallback" };
      }
    }),
  );
  const report = simulateStudy(
    p,
    assignments.map((cohort, i) => ({ id: identifiers[i], cohort })),
  );
  report.id = randomUUID();
  report.flagSnapshot = before;
  const checks = await Promise.all(
    identifiers.slice(0, 12).map((id) => assignCohort(id, environmentKey)),
  );
  report.integrity.repeatChecks = checks.length;
  report.integrity.repeatPasses = checks.filter(
    (c, i) => fingerprint(c) === fingerprint(assignments[i]),
  ).length;
  if (before.length) {
    try {
      const after = await admin.read();
      report.integrity.configurationChanged =
        fingerprint(before) !== fingerprint(after);
    } catch {
      report.integrity.configurationChanged = true;
    }
  }
  return report;
}
