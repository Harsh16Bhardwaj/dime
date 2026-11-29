import { useEffect, useState } from "react";
interface NativeTraffic {
  at: string;
  size: number;
  groups: { arm: string; exposed: number; buyers: number; spent: number }[];
  ingestion: { accepted: number; requests: number };
  assumptions: string[];
}
interface NativeProvider {
  at: string;
  experiment: { id: number; status: string };
  results: {
    results: null | {
      as_of: string;
      payload: {
        metrics: {
          variants: Record<string, { n: number; sum: number }>;
          inference: Record<
            string,
            {
              lift: number;
              ci_low: number;
              ci_high: number;
              chance_to_win: number;
            }
          >;
        }[];
      };
    };
  };
  warehouse: { total_events_received: number }[];
}
export function NativeExperiment({ onOpen }: { onOpen: () => void }) {
  const [traffic, setTraffic] = useState<NativeTraffic | null>(null),
    [provider, setProvider] = useState<NativeProvider | null>(null),
    [error, setError] = useState(""),
    [detail, setDetail] = useState(false);
  useEffect(() => {
    void Promise.all([
      fetch("/native-traffic.json").then((r) => {
        if (!r.ok) throw Error("Traffic evidence unavailable");
        return r.json();
      }),
      fetch("/native-provider.json").then((r) => {
        if (!r.ok) throw Error("Provider snapshot unavailable");
        return r.json();
      }),
    ])
      .then(([t, p]) => {
        setTraffic(t);
        setProvider(p);
      })
      .catch((e) => setError(e.message));
  }, []);
  const result = provider?.results.results,
    metric = result?.payload.metrics[0],
    inference = metric?.inference.deals_first;
  return (
    <div
      className={
        "native-experiment " + (detail ? "show-method" : "show-result")
      }
    >
      <header>
        <div>
          <h2>SHOP ENTRY</h2>
          <p>Does an affordable combo first increase the first purchase?</p>
        </div>
        <div className="native-actions">
          <button
            className="native-mobile-method"
            onClick={() => setDetail((v) => !v)}
          >
            {detail ? "RESULT" : "METHOD"}
          </button>
          <button className="game-primary" onClick={onOpen}>
            TRY SHOP
          </button>
        </div>
      </header>
      <div className="lab-kpis">
        <article>
          <span>EXPERIMENT</span>
          <b>#{provider?.experiment.id ?? "—"}</b>
        </article>
        <article>
          <span>SYNTHETIC VISITS</span>
          <b>{traffic?.size ?? "—"}</b>
        </article>
        <article>
          <span>SDK BATCHES ACCEPTED</span>
          <b>
            {traffic
              ? traffic.ingestion.accepted + "/" + traffic.ingestion.requests
              : "—"}
          </b>
        </article>
        <article>
          <span>PROVIDER STATUS</span>
          <b>{result ? "COMPUTED" : "PENDING"}</b>
        </article>
      </div>
      <div className="native-cards">
        {["control", "deals_first"].map((arm) => {
          const local = traffic?.groups.find((g) => g.arm === arm),
            v = metric?.variants[arm];
          return (
            <article className="lab-panel" key={arm}>
              <header>
                <h2>{arm === "control" ? "BLADES FIRST" : "DEALS FIRST"}</h2>
                <span>
                  {arm === "control" ? "700 CR · NEEDLE" : "310 CR · STRIKE"}
                </span>
              </header>
              <strong className="native-rate">
                {v ? ((100 * v.sum) / v.n).toFixed(1) + "%" : "—"}
              </strong>
              <div className="lab-track">
                <i style={{ width: v ? (100 * v.sum) / v.n + "%" : "0%" }} />
              </div>
              <p>
                {v
                  ? v.sum + " purchases / " + v.n + " exposed identities"
                  : "Waiting for native provider results"}
              </p>
              <small>
                {local
                  ? "Receipt evidence: " + local.buyers + " / " + local.exposed
                  : "Loading evidence"}
              </small>
            </article>
          );
        })}
      </div>
      <div className="native-conclusion lab-panel">
        <header>
          <h2>{detail ? "MODEL & LIMITS" : "PROVIDER INFERENCE"}</h2>
          <button onClick={() => setDetail((v) => !v)}>
            {detail ? "RESULT" : "METHOD"}
          </button>
        </header>
        {detail ? (
          <p>
            One initial card per synthetic visit. Same 700 CR wallet and starter
            inventory. A seeded spending cap of 200–850 CR is drawn
            independently of the arm. A purchase occurs only if the actual price
            fits the cap and the shared economy accepts it. This deliberately
            models affordability; it does not estimate human preference or real
            business lift.
          </p>
        ) : (
          <>
            <p>
              {inference
                ? "Flagsmith reports " +
                  (100 * inference.lift).toFixed(1) +
                  "% modeled lift; 95% credible interval " +
                  (100 * inference.ci_low).toFixed(1) +
                  "% to " +
                  (100 * inference.ci_high).toFixed(1) +
                  "%. Chance to beat control: " +
                  (inference.chance_to_win > 0.9999
                    ? ">99.99"
                    : (100 * inference.chance_to_win).toFixed(2)) +
                  "%."
                : "Native results are still processing. Local receipts are not a substitute for provider inference."}
            </p>
            <p className="native-warning">
              SYNTHETIC RESULT · The outcome follows the spending-cap model.
              Validate with real players before rollout.
            </p>
          </>
        )}
        <small>
          Captured provider results:{" "}
          {result ? new Date(result.as_of).toLocaleString() : "pending"} · This
          panel is a saved, auditable snapshot.
        </small>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
