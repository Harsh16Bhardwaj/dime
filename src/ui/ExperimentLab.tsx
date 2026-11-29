import { NativeSandbox } from "./NativeSandbox";
import { NativeExperiment } from "./NativeExperiment";
import { useEffect, useState } from "react";
import { api } from "../services/api";
import {
  interval,
  type StudyReport,
  type StudyParams,
  type StudyGroup,
  type FlagView,
} from "../domain/study";
import "./lab.css";
type Tab = "native" | "results" | "agents" | "flags" | "runs" | "method";
interface Run {
  id: string;
  params: StudyParams;
  status: string;
  created: number;
  totals?: StudyReport["totals"];
  error?: string;
  url?: string;
  model?: string;
}
interface Audit {
  id: string;
  status: string;
  created: number;
  request: { reason: string; change: { name: string } };
  before_state?: FlagView;
  after_state?: FlagView;
  error?: string;
}
interface Players {
  accounts: number;
  eligibleAccounts: number;
  excludedLegacy: number;
  groups: Pick<
    StudyGroup,
    | "arm"
    | "assigned"
    | "exposed"
    | "eligibleTwo"
    | "laterBuyers"
    | "spend"
    | "firstSlots"
    | "conversion"
  >[];
  note: string;
}
const label: Record<string, string> = {
  onboarding_focus_v1: "FOCUS",
  ad_policy_v1: "AD POLICY",
  ads_enabled: "LIVE ADS",
  market_roster_v2: "ROSTER",
  market_economy_v2: "WALLET",
  market_featured_v1: "OFFERS",
  market_deals_enabled: "DEALS",
  dime_demo_probe: "DEMO PROBE",
  dime_shop_entry_v1: "SHOP ENTRY",
};
const pct = (n: number | null | undefined) =>
  n == null ? "—" : (100 * n).toFixed(1) + "%";
function RateChart({
  groups,
}: {
  groups: {
    arm: string;
    eligibleTwo: number;
    laterBuyers: number;
    rate: StudyGroup["conversion"];
  }[];
}) {
  return (
    <div
      className="lab-rate-chart"
      role="img"
      aria-label="Later purchase rates with simulation intervals"
    >
      {groups.map((g) => (
        <div className="lab-rate" key={g.arm}>
          <header>
            <strong>{g.arm.replaceAll("_", " ").toUpperCase()}</strong>
            <span>
              {g.laterBuyers}/{g.eligibleTwo} · {pct(g.rate.value)}
            </span>
          </header>
          <div className="lab-track">
            <i style={{ width: pct(g.rate.value ?? 0) }} />
            {g.rate.low !== null && (
              <b
                style={{
                  left: pct(g.rate.low),
                  width: pct((g.rate.high ?? 0) - g.rate.low),
                }}
              />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
export function ExperimentLab({
  operator,
  onSignIn,
}: {
  operator: boolean;
  onSignIn: () => void;
}) {
  const [sandbox, setSandbox] = useState(false);
  const [tab, setTab] = useState<Tab>("native"),
    [data, setData] = useState<"synthetic" | "players">("synthetic"),
    [report, setReport] = useState<StudyReport | null>(null),
    [runs, setRuns] = useState<Run[]>([]),
    [published, setPublished] = useState<Run[]>([]),
    [flags, setFlags] = useState<FlagView[]>([]),
    [audit, setAudit] = useState<Audit[]>([]),
    [players, setPlayers] = useState<Players | null>(null),
    [dimension, setDimension] = useState<keyof StudyReport["groups"]>("focus"),
    [agent, setAgent] = useState(0),
    [page, setPage] = useState(0),
    [methodPage, setMethodPage] = useState(0),
    [chartView, setChartView] = useState("rate"),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [showRun, setShowRun] = useState(false),
    [params, setParams] = useState<StudyParams>({
      seed: 42,
      size: 360,
      scenario: "neutral",
      mockAds: false,
    }),
    [edit, setEdit] = useState<FlagView | null>(null),
    [enabled, setEnabled] = useState(false),
    [weights, setWeights] = useState<Record<string, string>>({}),
    [reason, setReason] = useState("Submission demo verification");
  const refresh = async () => {
    if (!operator) return;
    try {
      const results = await Promise.allSettled([
        api<{ flags: FlagView[] }>("/ops/flags"),
        api<{ runs: Run[] }>("/ops/runs"),
        api<{ entries: Audit[] }>("/ops/audit"),
        api<Players>("/ops/players"),
      ]);
      if (results[0].status === "fulfilled") setFlags(results[0].value.flags);
      if (results[1].status === "fulfilled") setRuns(results[1].value.runs);
      if (results[2].status === "fulfilled") setAudit(results[2].value.entries);
      if (results[3].status === "fulfilled") setPlayers(results[3].value);
      const failure = results.find((r) => r.status === "rejected");
      if (failure?.status === "rejected")
        setError(String(failure.reason.message ?? failure.reason));
    } catch (e) {
      setError((e as Error).message);
    }
  };
  useEffect(() => {
    void fetch("/demo-studies.json")
      .then((r) => r.json())
      .then(setPublished)
      .catch(() => {});
    void fetch("/demo-study.json")
      .then((r) => {
        if (!r.ok) throw Error("Demo report is being prepared.");
        return r.json();
      })
      .then((r: StudyReport) => setReport(r))
      .catch((e) => setNotice(e.message));
  }, []);
  useEffect(() => {
    if (!operator) {
      setPlayers(null);
      setFlags([]);
      setAudit([]);
      setRuns([]);
    }
    void refresh();
  }, [operator]);
  const load = async (id: string) => {
    setBusy(true);
    try {
      if (!operator) {
        const saved = published.find((r) => r.id === id);
        if (
          !saved?.url ||
          !/^\/demo-study(?:-(?:spotlight|budget|ads))?\.json$/.test(saved.url)
        )
          throw Error("Unknown published report");
        const response = await fetch(saved.url);
        if (!response.ok) throw Error("Published report unavailable");
        setReport(await response.json());
        setTab("results");
        setData("synthetic");
        return;
      }
      const d = await api<{
        report: StudyReport | null;
        status: string;
        error?: string;
      }>("/ops/run?id=" + encodeURIComponent(id));
      if (!d.report) throw Error(d.error ?? "Run is " + d.status);
      setReport(d.report);
      setAgent(0);
      setTab("results");
      setData("synthetic");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const run = async () => {
    setShowRun(false);
    setBusy(true);
    setNotice(
      "Evaluating Flagsmith identities, then running the seeded choice model…",
    );
    try {
      const d = await api<{ report: StudyReport }>("/ops/runs", { params });
      setReport(d.report);
      setAgent(0);
      setData("synthetic");
      setTab("results");
      setNotice(
        "Simulation saved. These are modeled choices, not human results.",
      );
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const openFlag = (flag: FlagView, rollback?: FlagView) => {
    setEdit(flag);
    setEnabled((rollback ?? flag).enabled);
    setWeights(
      Object.fromEntries(
        (rollback ?? flag).variants.map((v) => [v.value, String(v.weight)]),
      ),
    );
    setReason(
      rollback
        ? "Rollback to recorded configuration"
        : "Submission demo verification",
    );
  };
  const apply = async () => {
    if (!edit) return;
    setBusy(true);
    try {
      await api("/ops/flags", {
        operationId: crypto.randomUUID(),
        reason,
        change: {
          name: edit.name,
          expected: edit.fingerprint,
          ...(edit.variants.length
            ? {
                weights: Object.fromEntries(
                  Object.entries(weights).map(([k, v]) => [k, Number(v)]),
                ),
              }
            : { enabled }),
        },
      });
      setEdit(null);
      setNotice("Flagsmith readback verified. Change recorded in audit.");
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const exportReport = async () => {
    if (tab === "native") {
      try {
        const [traffic, provider] = await Promise.all(
          ["/native-traffic.json", "/native-provider.json"].map((u) =>
            fetch(u).then((r) => {
              if (!r.ok)
                throw Error("Evidence export is unavailable. Try again.");
              return r.json();
            }),
          ),
        );
        const url = URL.createObjectURL(
          new Blob([JSON.stringify({ traffic, provider }, null, 2)], {
            type: "application/json",
          }),
        );
        const a = document.createElement("a");
        a.href = url;
        a.download = "dime-native-synthetic-evidence.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch (e) {
        setError((e as Error).message);
      }
      return;
    }
    const exported = data === "players" ? players : report;
    if (!exported) return;
    const url = URL.createObjectURL(
        new Blob([JSON.stringify(exported, null, 2)], {
          type: "application/json",
        }),
      ),
      a = document.createElement("a");
    a.href = url;
    a.download =
      data === "players"
        ? "dime-observed-players.json"
        : "dime-synthetic-" +
          report!.params.seed +
          "-" +
          report!.params.scenario +
          ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const history = operator ? runs : published;
  const shownFlags = operator ? flags : (report?.flagSnapshot ?? []),
    groups =
      data === "synthetic"
        ? (report?.groups[dimension] ?? [])
        : (players?.groups ?? []),
    g = groups.map((g) => ({
      ...g,
      rate:
        data === "synthetic" ? (g as StudyGroup).laterConversion : g.conversion,
    })),
    current = report?.agents[agent],
    total = report?.totals;
  const chartGroups =
    data === "synthetic" && dimension === "ads"
      ? g.map((c) => ({
          ...c,
          eligibleTwo: c.assigned,
          laterBuyers: (c as unknown as StudyGroup).fourMatches,
          rate: interval((c as unknown as StudyGroup).fourMatches, c.assigned),
        }))
      : g;
  return (
    <section className="lab-page" aria-label="Experiment dashboard">
      <header className="lab-header">
        <div>
          <h1>LAB</h1>
          <span>EXPERIMENTS & OPERATIONS</span>
        </div>
        <div>
          <button disabled={busy} onClick={exportReport}>
            EXPORT
          </button>
          {operator ? (
            <>
              <button disabled={busy} onClick={() => void refresh()}>
                REFRESH
              </button>
              <button
                className="game-primary"
                disabled={busy}
                onClick={() => setShowRun(true)}
              >
                RUN
              </button>
            </>
          ) : (
            <button className="game-primary" onClick={onSignIn}>
              OPERATOR
            </button>
          )}
        </div>
      </header>
      <div className={"lab-evidence " + data} role="status">
        <strong>
          {tab === "native"
            ? "NATIVE EXPERIMENT"
            : tab === "flags"
              ? operator
                ? "LIVE CONFIGURATION"
                : "CAPTURED CONFIGURATION"
              : tab === "runs"
                ? "RUNS & AUDIT"
                : tab === "method"
                  ? "METHOD"
                  : data === "synthetic"
                    ? "SYNTHETIC"
                    : "OBSERVED PLAYERS"}
        </strong>
        <span>
          {tab === "native"
            ? "Real Flagsmith experiment · Synthetic visits · Captured provider results"
            : tab === "flags"
              ? "Provider configuration, separate from measured behavior"
              : tab === "runs"
                ? "Synthetic simulation history and real operator changes"
                : tab === "method"
                  ? "Hypotheses, assumptions and limits"
                  : data === "synthetic"
                    ? report
                      ? report.totals.agents +
                        " modeled agents · " +
                        report.integrity.liveAssignments +
                        " live Flagsmith assignments · " +
                        report.params.scenario
                      : "Loading saved demonstration…"
                    : operator
                      ? "Server records only · legacy cohorts excluded"
                      : "Operator access required"}
        </span>
        <b>
          {tab === "flags"
            ? operator
              ? "SERVER VERIFIED"
              : "READ ONLY"
            : tab === "runs" || tab === "method"
              ? ""
              : data === "synthetic"
                ? "NOT HUMAN FINDINGS"
                : "PRIVATE"}
        </b>
      </div>
      <nav className="lab-tabs" aria-label="Dashboard sections">
        {(
          ["native", "results", "agents", "flags", "runs", "method"] as const
        ).map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              setTab(t);
              setPage(0);
              if (t === "agents") setData("synthetic");
            }}
          >
            {t.toUpperCase()}
          </button>
        ))}
      </nav>
      <div className="lab-body">
        {tab === "native" && (
          <NativeExperiment onOpen={() => setSandbox(true)} />
        )}
        {tab === "results" && (
          <>
            <div className="lab-filters">
              <label>
                DATA
                <select
                  aria-label="Evidence data"
                  value={data}
                  onChange={(e) => setData(e.target.value as typeof data)}
                >
                  <option value="synthetic">Synthetic</option>
                  <option value="players">Players</option>
                </select>
              </label>
              {data === "synthetic" && (
                <label>
                  COMPARE
                  <select
                    aria-label="Experiment dimension"
                    value={dimension}
                    onChange={(e) =>
                      setDimension(e.target.value as typeof dimension)
                    }
                  >
                    <option value="focus">Onboarding focus</option>
                    <option value="economy">Price + credit package</option>
                    <option value="roster">Starter roster</option>
                    <option value="featured">Featured offer</option>
                    <option value="ads">Mock ad policy</option>
                  </select>
                </label>
              )}
              <button
                className="lab-view-toggle"
                onClick={() =>
                  setChartView((v) => (v === "rate" ? "choices" : "rate"))
                }
              >
                {chartView === "rate" ? "CHOICES" : "RATE"}
              </button>
              <span>
                {data === "synthetic" && report
                  ? "SEED " +
                    report.params.seed +
                    " · " +
                    (report.params.mockAds ? "MOCK ADS ON" : "MOCK ADS OFF")
                  : ""}
              </span>
            </div>
            {data === "players" && !operator ? (
              <div className="lab-empty">
                <h2>OPERATOR ACCESS</h2>
                <p>
                  Player results are private. The synthetic demonstration stays
                  available without a login.
                </p>
                <button onClick={onSignIn}>SIGN IN</button>
              </div>
            ) : (
              <>
                <div className="lab-kpis">
                  <article>
                    <span>{data === "synthetic" ? "AGENTS" : "ACCOUNTS"}</span>
                    <b>
                      {data === "synthetic"
                        ? (total?.agents ?? "—")
                        : (players?.accounts ?? "—")}
                    </b>
                  </article>
                  <article>
                    <span>
                      {data === "synthetic"
                        ? "ANY BUYERS"
                        : "ELIGIBLE ACCOUNTS"}
                    </span>
                    <b>
                      {data === "synthetic"
                        ? (total?.buyers ?? "—")
                        : (players?.eligibleAccounts ?? "—")}
                    </b>
                  </article>
                  <article>
                    <span>
                      {data === "synthetic"
                        ? "CREDITS SPENT"
                        : "LEGACY EXCLUDED"}
                    </span>
                    <b>
                      {data === "synthetic"
                        ? (total?.spend.toLocaleString() ?? "—")
                        : (players?.excludedLegacy ?? "—")}
                    </b>
                  </article>
                  <article>
                    <span>
                      {data === "synthetic"
                        ? "MODELED D1 / MATURE"
                        : "DATA SOURCE"}
                    </span>
                    <b>
                      {data === "synthetic" && total
                        ? total.returned + "/" + total.mature
                        : "SERVER"}
                    </b>
                  </article>
                </div>
                <div className={"lab-results-grid view-" + chartView}>
                  <article className="lab-panel">
                    <header>
                      <h2>
                        {data === "synthetic" && dimension === "ads"
                          ? "4 MATCHES"
                          : "LATER BUYERS"}
                      </h2>
                      <span>
                        {data === "synthetic" && dimension === "ads"
                          ? "agents reaching four matches / assigned"
                          : "buyers / agents completing two matches"}
                      </span>
                    </header>
                    {g.length ? (
                      <RateChart groups={chartGroups} />
                    ) : (
                      <p>
                        No eligible prospective cohort yet. Existing accounts
                        are not retroactively randomized.
                      </p>
                    )}
                    <small>
                      {data === "synthetic"
                        ? "95% intervals describe this choice model, not people."
                        : "Descriptive intervals; small samples do not establish lift."}
                    </small>
                  </article>
                  <article className="lab-panel lab-cohort-panel">
                    <header>
                      <h2>COUNTS</h2>
                    </header>
                    <table>
                      <thead>
                        <tr>
                          <th>ARM</th>
                          <th>ASSIGNED</th>
                          <th>EXPOSED</th>
                          <th>2 MATCHES</th>
                          <th>LATER BUYERS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {g.map((c) => (
                          <tr key={c.arm}>
                            <th>{c.arm.replaceAll("_", " ")}</th>
                            <td>{c.assigned}</td>
                            <td>{c.exposed}</td>
                            <td>{c.eligibleTwo}</td>
                            <td>{c.laterBuyers}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="lab-slot-chart">
                      <h3>FIRST LATER PART</h3>
                      {g.map((c) => {
                        const all = Object.values(c.firstSlots).reduce(
                          (a, b) => a + b,
                          0,
                        );
                        return (
                          <section className="lab-mix" key={c.arm}>
                            <header>
                              {c.arm.replaceAll("_", " ")} · {all} individual
                              buyers
                            </header>
                            <div>
                              {["core", "ring", "disc", "hub", "tip"].map(
                                (slot) => (
                                  <i
                                    key={slot}
                                    className={"mix-" + slot}
                                    title={
                                      slot +
                                      ": " +
                                      (c.firstSlots[slot] ?? 0) +
                                      "/" +
                                      all
                                    }
                                    style={{
                                      width: all
                                        ? (100 * (c.firstSlots[slot] ?? 0)) /
                                            all +
                                          "%"
                                        : "0%",
                                    }}
                                  />
                                ),
                              )}
                            </div>
                          </section>
                        );
                      })}
                      <p className="lab-mix-legend">
                        CORE · RING · DISC · HUB · TIP
                      </p>
                      <small>
                        Individual-part buyers only. Whole blades and combos
                        stay separate.
                      </small>
                    </div>
                  </article>
                </div>
                {dimension === "ads" && data === "synthetic" && total && (
                  <div className="lab-ads-summary">
                    {total.impressions} modeled impressions · $
                    {total.mockValueUsd.toFixed(3)} assumed value at $2 CPM ·
                    NOT REVENUE · live ads remain off
                  </div>
                )}
              </>
            )}
          </>
        )}
        {tab === "agents" && (
          <article className="lab-panel lab-agent">
            <header>
              <h2>MODELED AGENT</h2>
              <div>
                <button
                  aria-label="Previous agent"
                  disabled={!agent}
                  onClick={() => setAgent((n) => n - 1)}
                >
                  ‹
                </button>
                <span>
                  {agent + 1}/{report?.agents.length ?? 0}
                </span>
                <button
                  aria-label="Next agent"
                  disabled={!report || agent >= report.agents.length - 1}
                  onClick={() => setAgent((n) => n + 1)}
                >
                  ›
                </button>
              </div>
            </header>
            {current ? (
              <>
                <div className="lab-agent-facts">
                  <span>
                    ASSUMED PERSONA <b>{current.persona}</b>
                  </span>
                  <span>
                    FOCUS <b>{current.assignment.focus}</b>
                  </span>
                  <span>
                    WALLET <b>{current.assignment.economy}</b>
                  </span>
                  <span>
                    MATCHES <b>{current.matches}</b>
                  </span>
                  <span>
                    CORE DATA <b>{current.assignment.source}</b>
                  </span>
                  <span>
                    BALANCE <b>{current.balance} CR</b>
                  </span>
                </div>
                <table>
                  <thead>
                    <tr>
                      <th>PHASE</th>
                      <th>ACTION</th>
                      <th>ITEM</th>
                      <th>CREDITS</th>
                      <th>RESULT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {current.actions.slice(0, 7).map((a, i) => (
                      <tr key={i}>
                        <td>
                          {a.phase === "subsequent" ? "LATER" : "INITIAL"}
                        </td>
                        <td>{a.kind.replace("purchase-", "")}</td>
                        <td>{a.item}</td>
                        <td>{a.cost}</td>
                        <td>{a.accepted ? "SAVED" : "REJECTED"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p>
                  The persona is an input assumption, not a preference inferred
                  from these choices. Wallets and purchases use the game rules;
                  match outcomes are modeled.
                </p>
              </>
            ) : (
              <p>Run or load a simulation first.</p>
            )}
          </article>
        )}
        {tab === "flags" && (
          <>
            <div className="lab-filters">
              <strong>
                {operator ? "LIVE PROVIDER STATE" : "CAPTURED DEMO SNAPSHOT"}
              </strong>
              <span>
                {operator
                  ? "Project DIME · whitelisted controls only"
                  : "Sign in as operator to refresh or change flags."}
              </span>
            </div>
            <div className="lab-flag-grid">
              {shownFlags.slice(page * 4, page * 4 + 4).map((f) => (
                <article className="lab-panel lab-flag" key={f.name}>
                  <header>
                    <h2>{label[f.name] ?? f.name}</h2>
                    <b className={f.enabled ? "is-on" : ""}>
                      {f.enabled ? "ON" : "OFF"}
                    </b>
                  </header>
                  <code>{f.name}</code>
                  <p>
                    {f.variants.length
                      ? f.variants
                          .map((v) => v.value + " " + v.weight + "%")
                          .join(" · ")
                      : f.name === "dime_demo_probe"
                        ? "Demonstration signal only; no gameplay effect."
                        : f.name === "ads_enabled"
                          ? "Production ads stay off. Mock ads run only in simulation."
                          : "New deal claims follow this switch within 30s."}
                  </p>
                  {operator && f.editable ? (
                    <button disabled={busy} onClick={() => openFlag(f)}>
                      {f.variants.length ? "WEIGHTS" : "CHANGE"}
                    </button>
                  ) : (
                    <span className="lab-readonly">READ ONLY</span>
                  )}
                </article>
              ))}
            </div>
            <div className="lab-pages">
              <button disabled={!page} onClick={() => setPage((n) => n - 1)}>
                ‹
              </button>
              <span>
                {page + 1}/{Math.max(1, Math.ceil(shownFlags.length / 4))}
              </span>
              <button
                disabled={(page + 1) * 4 >= shownFlags.length}
                onClick={() => setPage((n) => n + 1)}
              >
                ›
              </button>
            </div>
          </>
        )}
        {tab === "runs" && (
          <article className="lab-panel lab-history">
            <header>
              <h2>RUNS & AUDIT</h2>
              <span>
                {operator
                  ? "Private operator history"
                  : "Published synthetic sensitivity cases"}
              </span>
            </header>
            {history.length ? (
              <>
                <div className="lab-history-list">
                  {history.slice(page * 4, page * 4 + 4).map((r) => (
                    <button
                      key={r.id}
                      disabled={busy || r.status !== "complete"}
                      onClick={() => void load(r.id)}
                    >
                      <strong>
                        {r.params.mockAds
                          ? "ADS MODEL"
                          : r.params.scenario.toUpperCase()}{" "}
                        · {r.params.size}
                      </strong>
                      <span>
                        Seed {r.params.seed} · {r.status} ·{" "}
                        {new Date(Number(r.created)).toLocaleString()}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="lab-pages">
                  <button
                    disabled={!page}
                    onClick={() => setPage((n) => n - 1)}
                  >
                    ‹
                  </button>
                  <span>
                    {page + 1}/{Math.max(1, Math.ceil(history.length / 4))}
                  </span>
                  <button
                    disabled={(page + 1) * 4 >= history.length}
                    onClick={() => setPage((n) => n + 1)}
                  >
                    ›
                  </button>
                </div>
                {operator && <h3>LAST FLAG CHANGES</h3>}
                {operator &&
                  audit.slice(0, 3).map((a) => (
                    <div className="lab-audit" key={a.id}>
                      <span>
                        <b>{a.request.change.name}</b> · {a.status}
                        <small>{a.request.reason}</small>
                      </span>
                      {a.status === "applied" && a.before_state && (
                        <button
                          disabled={busy}
                          onClick={() => {
                            const live = flags.find(
                              (f) => f.name === a.request.change.name,
                            );
                            if (live) openFlag(live, a.before_state);
                          }}
                        >
                          REVERT
                        </button>
                      )}
                    </div>
                  ))}
              </>
            ) : (
              <p>
                Public viewers can inspect the saved synthetic report and export
                it. Player data and controls require the separate operator
                account.
              </p>
            )}
          </article>
        )}
        {tab === "method" && (
          <article className="lab-panel lab-method">
            <h2>METHOD</h2>
            <section>
              <h3>
                {
                  [
                    [
                      "ONBOARDING",
                      "Ring-first, disc-first or balanced. Spotlight lasts for two completed matches. Primary outcome: first later individual-part choice. Secondary: later buyer rate, spend, upgrades and slot diversity. Whole blades and combos are counted separately.",
                    ],
                    [
                      "WALLET + OFFERS",
                      "Premium combines 10% higher prices and 10% more starting credits. It does not identify price elasticity alone. Starter roster and featured offer are additional factors. Freeze other factors or compare within cells before attributing a difference.",
                    ],
                    [
                      "MOCK ADS",
                      "None, menu return, post-win and post-match use the existing eligibility rules: first two matches excluded, one claim per match, two per session. Production ads remain off. Synthetic impressions and assumed CPM value are not real views or revenue.",
                    ],
                    [
                      "WHAT WE CAN CLAIM",
                      "Live Flagsmith evaluations validate routing and stable assignment. The simulation validates game economy operations, receipts, instrumentation and sensitivity under declared assumptions. It does not discover human preferences or prove conversion lift. Neutral and alternative models reuse the same seeded latent personas.",
                    ],
                    [
                      "HUMAN STUDY",
                      "Run onboarding and ads sequentially. Pre-register the primary metric and guardrails; hold roster, prices and offers fixed for an isolated onboarding trial. Choose sample size from pilot rates before looking at outcomes. Collect real audience data, then wait 48 hours to classify D1 maturity.",
                    ],
                    [
                      "GUARDRAILS",
                      "Each run records seed, model, assignment sources and a captured flag configuration. Wallets cannot overdraw and duplicate receipts cannot charge twice. New-account assignments persist. Operator changes require authentication, a reason, fresh state and provider readback; rollback is a new audited change.",
                    ],
                  ][methodPage][0]
                }
              </h3>
              <p>
                {
                  [
                    [
                      "ONBOARDING",
                      "Ring-first, disc-first or balanced. Spotlight lasts for two completed matches. Primary outcome: first later individual-part choice. Secondary: later buyer rate, spend, upgrades and slot diversity. Whole blades and combos are counted separately.",
                    ],
                    [
                      "WALLET + OFFERS",
                      "Premium combines 10% higher prices and 10% more starting credits. It does not identify price elasticity alone. Starter roster and featured offer are additional factors. Freeze other factors or compare within cells before attributing a difference.",
                    ],
                    [
                      "MOCK ADS",
                      "None, menu return, post-win and post-match use the existing eligibility rules: first two matches excluded, one claim per match, two per session. Production ads remain off. Synthetic impressions and assumed CPM value are not real views or revenue.",
                    ],
                    [
                      "WHAT WE CAN CLAIM",
                      "Live Flagsmith evaluations validate routing and stable assignment. The simulation validates game economy operations, receipts, instrumentation and sensitivity under declared assumptions. It does not discover human preferences or prove conversion lift. Neutral and alternative models reuse the same seeded latent personas.",
                    ],
                    [
                      "HUMAN STUDY",
                      "Run onboarding and ads sequentially. Pre-register the primary metric and guardrails; hold roster, prices and offers fixed for an isolated onboarding trial. Choose sample size from pilot rates before looking at outcomes. Collect real audience data, then wait 48 hours to classify D1 maturity.",
                    ],
                    [
                      "GUARDRAILS",
                      "Each run records seed, model, assignment sources and a captured flag configuration. Wallets cannot overdraw and duplicate receipts cannot charge twice. New-account assignments persist. Operator changes require authentication, a reason, fresh state and provider readback; rollback is a new audited change.",
                    ],
                  ][methodPage][1]
                }
              </p>
            </section>
            <div className="lab-pages">
              <button
                aria-label="Previous method topic"
                disabled={methodPage === 0}
                onClick={() => setMethodPage((n) => n - 1)}
              >
                ‹
              </button>
              <span>{methodPage + 1}/6</span>
              <button
                aria-label="Next method topic"
                disabled={methodPage === 5}
                onClick={() => setMethodPage((n) => n + 1)}
              >
                ›
              </button>
            </div>
          </article>
        )}
      </div>
      <footer className="lab-footer">
        <span>
          {busy
            ? "WORKING · Provider requests are bounded"
            : notice ||
              "Synthetic choices are not player findings. Export includes model assumptions and assignment sources."}
        </span>
        <a href="#home">GAME</a>
      </footer>
      {showRun && (
        <div className="game-scrim">
          <section
            className="game-dialog lab-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Run simulation"
          >
            <h2>RUN</h2>
            <label>
              SEED
              <input
                aria-label="Simulation seed"
                type="number"
                min={1}
                max={2147483647}
                value={params.seed}
                onChange={(e) =>
                  setParams((p) => ({ ...p, seed: Number(e.target.value) }))
                }
              />
            </label>
            <label>
              AGENTS
              <select
                aria-label="Simulation size"
                value={params.size}
                onChange={(e) =>
                  setParams((p) => ({ ...p, size: Number(e.target.value) }))
                }
              >
                {[24, 120, 360, 720].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label>
              MODEL
              <select
                aria-label="Behavior model"
                value={params.scenario}
                onChange={(e) =>
                  setParams((p) => ({
                    ...p,
                    scenario: e.target.value as StudyParams["scenario"],
                  }))
                }
              >
                <option value="neutral">
                  Neutral: no imposed spotlight effect
                </option>
                <option value="spotlight">Spotlight-sensitive</option>
                <option value="budget">Budget-sensitive</option>
              </select>
            </label>
            {params.mockAds && (
              <label>
                AD FRICTION
                <input
                  aria-label="Model ad friction"
                  type="checkbox"
                  checked={params.adFriction === true}
                  onChange={(e) =>
                    setParams((p) => ({ ...p, adFriction: e.target.checked }))
                  }
                />
              </label>
            )}
            <label>
              MOCK ADS
              <input
                aria-label="Simulate mock ads"
                type="checkbox"
                checked={params.mockAds}
                onChange={(e) =>
                  setParams((p) => ({ ...p, mockAds: e.target.checked }))
                }
              />
            </label>
            <p>
              Real Flagsmith assignments. Seeded modeled choices and outcomes.
              No player accounts or earned revenue are created.
            </p>
            <div>
              <button onClick={() => setShowRun(false)}>CANCEL</button>
              <button
                className="game-primary"
                disabled={busy}
                onClick={() => void run()}
              >
                RUN
              </button>
            </div>
          </section>
        </div>
      )}
      {edit && (
        <div className="game-scrim">
          <section
            className="game-dialog lab-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Change flag"
          >
            <h2>{label[edit.name]}</h2>
            {edit.variants.length ? (
              <>
                {edit.variants.map((v) => (
                  <label key={v.id}>
                    {v.value}
                    <input
                      aria-label={"Weight " + v.value}
                      type="number"
                      min={0}
                      max={100}
                      step={0.01}
                      value={weights[v.value]}
                      onChange={(e) =>
                        setWeights((w) => ({ ...w, [v.value]: e.target.value }))
                      }
                    />
                  </label>
                ))}
                <p>
                  New accounts and new simulations only. Saved player
                  assignments, inventory and prices are unchanged.
                </p>
              </>
            ) : (
              <>
                <label>
                  ENABLED
                  <input
                    aria-label="Flag enabled"
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => setEnabled(e.target.checked)}
                  />
                </label>
                <p>
                  {edit.name === "dime_demo_probe"
                    ? "Changes the real Flagsmith demo signal. It has no gameplay effect."
                    : "Changes live deal claims within 30 seconds. Existing owned items remain available."}
                </p>
              </>
            )}
            <label>
              REASON
              <input
                aria-label="Change reason"
                maxLength={200}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            <div>
              <button disabled={busy} onClick={() => setEdit(null)}>
                CANCEL
              </button>
              <button
                className="game-primary"
                disabled={busy || reason.trim().length < 8}
                onClick={() => void apply()}
              >
                APPLY
              </button>
            </div>
          </section>
        </div>
      )}
      {error && (
        <div className="game-scrim">
          <section
            className="game-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-label="Dashboard error"
          >
            <h2>UNAVAILABLE</h2>
            <p>{error}</p>
            <button onClick={() => setError("")}>Okay</button>
          </section>
        </div>
      )}
      {sandbox && <NativeSandbox onClose={() => setSandbox(false)} />}
    </section>
  );
}
