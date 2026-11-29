import { GameIcon } from "./GameIcon";
import { useEffect, useState } from "react";
import type { BladeState, MatchSnapshot } from "../engine/contracts";
import type { BladeBuild } from "../domain/catalogue";
import { familyOf, FAMILY_COLORS, powerFor } from "../domain/families";
function Gauge({
  label,
  value,
  max = 100,
  kind = "",
  valueText,
  threshold,
}: {
  label: string;
  value: number;
  max?: number;
  kind?: string;
  valueText?: string;
  threshold?: number;
}) {
  const [trail, setTrail] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setTrail(value), 400);
    return () => window.clearTimeout(timer);
  }, [value]);
  return (
    <div className={`fight-gauge ${kind}`}>
      <span>
        {kind.includes("heat") && <GameIcon name="heat" />}
        {label.replace(/^(Player|Rival) /, "")}
      </span>
      <div
        title={
          kind.includes("heat")
            ? `Power heat limit: ${threshold??85}%. Hits, hard turns, dash and powers add heat. Release steering to cool. At 100% drive is reduced until heat falls to 60%.`
            : kind === "core"
              ? "Finite power reserve. It does not refill during a round."
              : "Integrity: lose it all and the top bursts."
        }
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.min(max, Math.max(0, value))}
        aria-valuetext={valueText}
      >
        {threshold !== undefined && (
          <b
            className="gauge-threshold"
            style={{ left: threshold + "%" }}
            aria-hidden="true"
          />
        )}
        <em
          style={{
            width: `${Math.min(100, Math.max(0, (trail / max) * 100))}%`,
          }}
        />
        <i
          style={{
            width: `${Math.min(100, Math.max(0, (value / max) * 100))}%`,
          }}
        />
      </div>
    </div>
  );
}
function Fighter({
  state,
  build,
  rival = false,
  name,
}: {
  state?: BladeState;
  build: BladeBuild;
  rival?: boolean;
  name?: string;
}) {
  const family = familyOf(build.ring.definitionId),
    power = powerFor(build);
  return (
    <div
      className={`fighter ${(state?.strain ?? 0) > 75 ? "hot" : ""} ${rival ? "enemy" : ""}`}
      style={
        { "--fighter-color": FAMILY_COLORS[family][1] } as React.CSSProperties
      }
    >
      <div className="fighter-title">
        <span>
          {rival ? (state?.team === 0 ? "ALLY" : (name ?? "RIVAL")) : "YOU"}
        </span>
        <strong>
          {rival && state?.rivalStyle
            ? state.rivalStyle.toUpperCase()
            : family.toUpperCase()}
        </strong>
        <small>
          {state?.lastContactSlot
            ? state.lastContactSlot.toUpperCase()
            : power.role.toUpperCase()}
        </small>
      </div>
      <Gauge
        label={rival ? "Rival integrity" : "Player integrity"}
        value={state?.integrity ?? 100}
        max={state?.maxIntegrity ?? 100}
        kind="health"
      />
      <div className="fighter-bottom">
        <b>
          {state ? Math.round(state.rpm).toLocaleString() : "—"}{" "}
          <small>RPM</small>
        </b>
        <div className="fighter-reserves">
          <Gauge
            label={rival ? "Rival core" : "Player core"}
            value={state?.chargeJ ?? power.coreJ}
            max={power.coreJ}
            kind="core"
            valueText={
              Math.max(
                0,
                Math.floor(
                  ((state?.chargeJ ?? power.coreJ) + 1e-9) / power.power.costJ,
                ),
              ) + " full power uses remaining; core does not refill this round"
            }
          />
          <Gauge
            label={rival ? "Rival heat" : "Player heat"}
            value={state?.strain ?? 0}
            kind={`heat ${state?.thermalLatched || state?.powerStatus === "TOO HOT" ? "critical" : ""}`}
            threshold={Math.min(85, 100 - power.power.strain)}
            valueText={
              Math.round(state?.strain ?? 0) +
              "% heat; " +
              (state?.thermalLatched
                ? "drive reduced; coast until 60%"
                : state?.powerStatus === "TOO HOT"
                  ? "power blocked; coast to cool"
                  : (state?.heatCause ?? "release steering to cool"))
            }
          />
        </div>
      </div>
      <div className="heat-readout">
        <span>
          {state?.thermalLatched
            ? "COOLING — DRIVE REDUCED"
            : state?.powerStatus === "TOO HOT"
              ? "HOT · POWER BLOCKED"
              : state?.heatCause ||
                ((state?.strain ?? 0) > 75 ? "COAST TO COOL" : "")}
        </span>
        <b>
          {Math.round(state?.strain ?? 0)}% <small>HEAT</small>
        </b>
      </div>
      <div className="fighter-status">
        {state?.discEffect ||
          (state?.tactic === "dash"
            ? "DASH"
            : state?.tactic === "brace"
              ? "BRACING"
              : state?.tactic === "recovery"
                ? "RECOVERING"
                : state?.limiter ||
                  (state?.dischargeActive
                    ? power.power.name.toUpperCase()
                    : ""))}
        <span>
          {state?.pose && state.pose.tilt > 0.45 ? "OFF BALANCE" : ""}
        </span>
      </div>
    </div>
  );
}
export function FightHud({
  snapshot,
  builds,
  paused = false,
  names,
}: {
  snapshot: MatchSnapshot | null;
  builds: readonly BladeBuild[];
  paused?: boolean;
  names?: readonly string[];
}) {
  return (
    <div className="fight-hud">
      <Fighter
        state={snapshot?.blades[0]}
        build={builds[0]}
        name={names?.[0]}
      />
      <div className="fight-timer">
        <strong>
          {Math.max(0, 90 - (snapshot?.tick ?? 0) / 60).toFixed(0)}
        </strong>
        <small>{paused ? "PAUSED" : "DUEL"}</small>
      </div>
      <Fighter
        state={snapshot?.blades[1]}
        build={builds[1]}
        name={names?.[1]}
        rival
      />
      {snapshot && snapshot.blades.length > 2 && (
        <div className="extra-fighters">
          {snapshot.blades.slice(2).map((b, i) => (
            <Fighter
              key={b.id}
              state={b}
              build={builds[i + 2]}
              name={names?.[i + 2]}
              rival
            />
          ))}
        </div>
      )}
    </div>
  );
}
