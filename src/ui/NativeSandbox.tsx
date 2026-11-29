import { useEffect, useRef, useState } from "react";
import { createFlagsmithInstance } from "@flagsmith/flagsmith";
import { Market } from "./Market";
import {
  createMarketProfile,
  applyEconomyOperation,
  type LocalProfile,
} from "../domain/economy";
export function NativeSandbox({ onClose }: { onClose: () => void }) {
  const [profile, setProfile] = useState<LocalProfile | null>(null),
    [arm, setArm] = useState(""),
    [error, setError] = useState(""),
    [sent, setSent] = useState(false);
  const client = useRef<ReturnType<typeof createFlagsmithInstance> | null>(
      null,
    ),
    exposed = useRef(false);
  useEffect(() => {
    let live = true;
    const c = createFlagsmithInstance();
    client.current = c;
    const id = "dime-native-synth-browser-" + crypto.randomUUID();
    void c
      .init({
        environmentID: import.meta.env.VITE_FLAGSMITH_ENVIRONMENT_ID,
        identity: id,
        enableEvents: true,
        enableAnalytics: false,
        cacheFlags: false,
        fetch: (u: RequestInfo | URL, i?: RequestInit) =>
          fetch(u, { ...i, signal: AbortSignal.timeout(10000) }),
      })
      .then(() => {
        if (!live) return;
        const f = c.getAllFlags().dime_shop_entry_v1;
        if (
          !f?.experiment?.inExperiment ||
          !["control", "deals_first"].includes(String(f.value))
        )
          throw Error(
            "Experiment enrollment unavailable. No exposure recorded.",
          );
        setArm(String(f.value));
        setProfile(
          createMarketProfile(id, "Synthetic demo", new Date().toISOString()),
        );
      })
      .catch((e) => live && setError(e.message));
    return () => {
      live = false;
      client.current = null;
      void c.close(5000);
    };
  }, []);
  useEffect(() => {
    if (profile && arm && !exposed.current) {
      client.current?.getExperimentFlag("dime_shop_entry_v1");
      exposed.current = true;
      void client.current?.flushEvents();
    }
  }, [profile, arm]);
  return (
    <div className="native-sandbox">
      <header>
        <strong>
          SYNTHETIC SHOP ·{" "}
          {arm === "deals_first"
            ? "DEALS FIRST"
            : arm
              ? "BLADES FIRST"
              : "CONNECTING"}
        </strong>
        <span>
          {profile ? profile.balance + " CR · LOCAL WALLET ONLY" : ""}
        </span>
        <button onClick={onClose}>CLOSE</button>
      </header>
      {profile && (
        <Market
          sandbox
          initialTab={arm === "deals_first" ? "deals" : "blades"}
          profile={profile}
          authenticated
          onSignIn={() => {}}
          quality="low"
          reducedMotion={false}
          onMetrics={() => {}}
          act={async (_id, op) => {
            const result = applyEconomyOperation(
              profile,
              op,
              crypto.randomUUID(),
              new Date().toISOString(),
            );
            setProfile(result.profile);
            if (op.type.startsWith("purchase") && !sent) {
              client.current?.trackEvent("dime_native_purchase", {
                value: 1,
                metadata: {
                  traffic: "synthetic",
                  source: "browser-sandbox",
                  credits: -result.delta,
                },
              });
              await client.current?.flushEvents();
              setSent(true);
            }
            return result.profile;
          }}
        />
      )}
      {error && (
        <div className="game-scrim">
          <section className="game-dialog" role="alertdialog">
            <h2>UNAVAILABLE</h2>
            <p>{error}</p>
            <button onClick={onClose}>Okay</button>
          </section>
        </div>
      )}
    </div>
  );
}
