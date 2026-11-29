import "./operator-env";
import { isOperator } from "./operator-env";
import type { Store } from "./store";
import { FlagAdmin, fingerprint } from "./flag-admin";
import { runStudy } from "./study-runner";
import { validateStudy } from "./study-simulator";
import { playerReport } from "./player-report";
import { randomUUID } from "node:crypto";
export async function operatorRoute(
  store: Store,
  path: string,
  method: string,
  body: Record<string, unknown>,
  identity: string | undefined,
  query: URLSearchParams,
  send: (status: number, data: unknown) => void,
  environmentKey?: string,
) {
  if (!path.startsWith("/api/ops/")) return false;
  if (!identity) {
    send(401, { error: "Sign in with the operator account." });
    return true;
  }
  if (!isOperator(identity)) {
    send(403, { error: "Operator access required." });
    return true;
  }
  const admin = new FlagAdmin();
  if (path === "/api/ops/flags" && method === "GET") {
    send(200, { flags: await admin.read(), at: new Date().toISOString() });
    return true;
  }
  if (path === "/api/ops/players" && method === "GET") {
    send(200, await playerReport(store));
    return true;
  }
  if (path === "/api/ops/audit" && method === "GET") {
    send(200, {
      entries: await store.all(
        "SELECT id,request,before_state,after_state,status,error,created FROM dime.operator_audit ORDER BY created DESC LIMIT 30",
      ),
    });
    return true;
  }
  if (path === "/api/ops/flags" && method === "POST") {
    const operationId = String(body.operationId ?? ""),
      change = body.change as {
        name: string;
        expected: string;
        enabled?: boolean;
        weights?: Record<string, number>;
      },
      reason = String(body.reason ?? "").trim();
    if (
      !/^[a-zA-Z0-9-]{16,80}$/.test(operationId) ||
      reason.length < 8 ||
      reason.length > 200 ||
      !change
    )
      throw Error("A transaction ID, reason and flag change are required.");
    const request = { change, reason };
    let duplicate = false;
    await store.transaction(async () => {
      await store.run(
        "SELECT pg_advisory_xact_lock(hashtext('dime-flag-operation'))",
      );
      const prior = await store.one<{ request: unknown; status: string }>(
        "SELECT request,status FROM dime.operator_audit WHERE id=?",
        operationId,
      );
      if (prior) {
        if (fingerprint(prior.request) !== fingerprint(request))
          throw Error("Transaction ID belongs to another change.");
        if (prior.status !== "applied")
          throw Error(
            "Previous change is incomplete. Refresh the provider state before retrying.",
          );
        duplicate = true;
        return;
      }
      const busy = await store.one(
        "SELECT 1 FROM dime.operator_audit WHERE status='pending' AND created>?",
        Date.now() - 120000,
      );
      if (busy) throw Error("Another flag change is in progress.");
      await store.run(
        "INSERT INTO dime.operator_audit(id,actor,request,status,created) VALUES(?,?,?,'pending',?)",
        operationId,
        identity,
        JSON.stringify(request),
        Date.now(),
      );
    });
    if (duplicate) {
      send(200, { duplicate: true, flags: await admin.read() });
      return true;
    }
    try {
      const result = await admin.update(change);
      await store.run(
        "UPDATE dime.operator_audit SET before_state=?,after_state=?,status='applied' WHERE id=?",
        JSON.stringify(result.before),
        JSON.stringify(result.after),
        operationId,
      );
      send(200, result);
    } catch (error) {
      await store.run(
        "UPDATE dime.operator_audit SET status='unconfirmed',error=? WHERE id=?",
        error instanceof Error ? error.message : "Provider change unconfirmed",
        operationId,
      );
      throw error;
    }
    return true;
  }
  if (path === "/api/ops/runs" && method === "GET") {
    send(200, {
      runs: await store.all(
        "SELECT id,params,status,error,created,report->'totals' AS totals FROM dime.study_runs WHERE report->>'model'='choice-model-2' OR status<>'complete' ORDER BY created DESC LIMIT 20",
      ),
    });
    return true;
  }
  if (path === "/api/ops/run" && method === "GET") {
    const row = await store.one(
      "SELECT id,status,error,report FROM dime.study_runs WHERE id=?",
      query.get("id"),
    );
    if (!row) {
      send(404, { error: "Run not found." });
      return true;
    }
    send(200, row);
    return true;
  }
  if (path === "/api/ops/runs" && method === "POST") {
    const params = validateStudy(body.params),
      id = randomUUID();
    await store.transaction(async () => {
      await store.run(
        "SELECT pg_advisory_xact_lock(hashtext('dime-study-run'))",
      );
      const recent = await store.one<{ count: string }>(
        "SELECT count(*) AS count FROM dime.study_runs WHERE actor=? AND created>?",
        identity,
        Date.now() - 600000,
      );
      if (Number(recent?.count ?? 0) >= 8)
        throw Error("Simulation limit reached. Try again in ten minutes.");
      const active = await store.one(
        "SELECT 1 FROM dime.study_runs WHERE status='running' AND created>?",
        Date.now() - 240000,
      );
      if (active) throw Error("A simulation is already running.");
      await store.run(
        "UPDATE dime.study_runs SET status='interrupted',error='Run exceeded its observation window' WHERE status='running' AND created<=?",
        Date.now() - 240000,
      );
      await store.run(
        "INSERT INTO dime.study_runs(id,actor,params,status,created) VALUES(?,?,?,'running',?)",
        id,
        identity,
        JSON.stringify(params),
        Date.now(),
      );
    });
    try {
      const report = await runStudy(params, environmentKey);
      report.id = id;
      await store.run(
        "UPDATE dime.study_runs SET status='complete',report=? WHERE id=?",
        JSON.stringify(report),
        id,
      );
      send(200, { id, report });
    } catch (error) {
      await store.run(
        "UPDATE dime.study_runs SET status='failed',error=? WHERE id=?",
        error instanceof Error ? error.message : "Run failed",
        id,
      );
      throw error;
    }
    return true;
  }
  send(404, { error: "Operator endpoint not found." });
  return true;
}
