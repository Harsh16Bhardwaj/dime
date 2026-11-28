import { useEffect, useState } from "react";
import { powerFor } from "../domain/families";
import type { BladeBuild } from "../domain/catalogue";
import { ShopToken } from "./ShopToken";
import { familyOf } from "../domain/families";
const titles = ["MOVE", "CLASH", "HEAT", "POWER"];
export function Tutorial({
  build,
  onClose,
  onPractice,
}: {
  build: BladeBuild;
  onClose: () => void;
  onPractice: () => void;
}) {
  const [step, setStep] = useState(0),
    [x, setX] = useState(0),
    [z, setZ] = useState(0),
    [heat, setHeat] = useState(0),
    [hit, setHit] = useState(false),
    [casts, setCasts] = useState(0),
    [active, setActive] = useState(false),
    [cooldown, setCooldown] = useState(0);
  const power = powerFor(build),
    counter = power.power.kind === "contact_counter",
    maxCasts = Math.floor((power.coreJ + 1e-9) / power.power.costJ);
  const move = (dx: number, dz: number) => {
    setX((v) => Math.max(-100, Math.min(100, v + dx)));
    setZ((v) => Math.max(-50, Math.min(50, v + dz)));
  };
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input")) return;
      if (step === 3 && e.code === 'Space') { e.preventDefault(); if (!e.repeat) cast(); return; }
      if (step === 2 && e.code.startsWith('Shift')) { e.preventDefault(); if (!e.repeat) setHeat(v=>Math.min(100,v+25)); return; }
      const keys: Record<string, number[]> = {
        KeyW: [0, -12],
        KeyS: [0, 12],
        KeyA: [-12, 0],
        KeyD: [12, 0],
        ArrowUp: [0, -12],
        ArrowDown: [0, 12],
        ArrowLeft: [-12, 0],
        ArrowRight: [12, 0],
      };
      if (step === 0 && keys[e.code]) {
        e.preventDefault();
        move(keys[e.code][0], keys[e.code][1]);
      }
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [step, casts, cooldown, maxCasts]);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown((v) => v - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setActive(false), counter ? 1800 : 1000);
    return () => clearTimeout(timer);
  }, [active, counter]);
  const strike = () => {
    setHit(true);
    setHeat((v) => Math.min(100, v + 18));
    setTimeout(() => setHit(false), 500);
  };
  const cast = () => {
    if (casts >= maxCasts || cooldown) return;
    setCasts((v) => v + 1);
    setActive(true);
    setCooldown(Math.ceil(power.power.cooldownMs / 1000));
  };
  return (
    <div className="game-scrim tutorial-scrim">
      <section
        className="game-dialog tutorial-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Learn DIME"
      >
        <header>
          <span>LEARN {step + 1}/4</span>
          <button aria-label="Close tutorial" onClick={onClose}>
            SKIP
          </button>
        </header>
        <h2>{titles[step]}</h2>
        <div
          className={
            "lesson-arena " +
            (hit ? "lesson-hit" : "") +
            (active ? " lesson-power" : "")
          }
        >
          <div
            className="lesson-top"
            style={{ transform: "translate(" + x + "px," + z + "px)" }}
          >
            <ShopToken family={familyOf(build.ring.definitionId)} />
          </div>
          {step === 1 && (
            <div className="lesson-rival">
              <ShopToken family="comet" />
            </div>
          )}
          {step === 2 && (
            <div className="lesson-heat">
              <meter
                aria-label="Tutorial heat"
                min={0}
                max={100}
                value={heat}
              />
              <b>{heat}%</b>
            </div>
          )}
          {step === 3 && (
            <strong className="lesson-state">
              {active
                ? counter
                  ? "ARMED · TAKE A HIT"
                  : "ACTIVE"
                : cooldown
                  ? "WAIT " + cooldown + "s"
                  : casts >= maxCasts
                    ? "CORE EMPTY"
                    : "READY"}
            </strong>
          )}
        </div>
        {step === 0 && (
          <>
            <p>Steer with WASD or the joystick. Shift dashes; Q braces.</p>
            <div className="lesson-actions">
              {[
                ["←", -15, 0],
                ["↑", 0, -12],
                ["↓", 0, 12],
                ["→", 15, 0],
              ].map(([label, dx, dz]) => (
                <button
                  key={label}
                  aria-label={"Move " + label}
                  onClick={() => move(Number(dx), Number(dz))}
                >
                  {label}
                </button>
              ))}
            </div>
          </>
        )}
        {step === 1 && (
          <>
            <p>
              Win by bursting, stopping or knocking out rivals. Build a run-up;
              brace to absorb hits. An exposed tip takes massive damage.
            </p>
            <div className="lesson-actions">
              <button onClick={strike}>STRIKE</button>
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <p>
              Hits, hard turns, dashes and powers add heat. At 100%, steering
              falls to 35% and powers lock until 60%. Coast to cool. A cast also fails if its heat cost would reach 100%.
            </p>
            <div className="lesson-actions">
              <button onClick={() => setHeat((v) => Math.min(100, v + 25))}>
                DASH
              </button>
              <button onClick={() => setHeat((v) => Math.max(0, v - 20))}>
                COAST
              </button>
            </div>
          </>
        )}
        {step === 3 && (
          <>
            <p>
              Space activates your core and disc. Ready after 6s; each cast
              spends finite core and starts a cooldown.
              {counter
                ? " Vector arms a counter: take an incoming hit before its window closes."
                : " Use it before a clash, when you have grip and room to attack."}
            </p>
            <div className="lesson-core">
              <meter
                aria-label="Tutorial core"
                min={0}
                max={maxCasts}
                value={maxCasts - casts}
              />
              <b>{maxCasts - casts} USES</b>
            </div>
            <div className="lesson-actions">
              <button
                disabled={casts >= maxCasts || cooldown > 0}
                onClick={cast}
              >
                {counter ? "ARM" : "POWER"}
              </button>
              {counter && (
                <button
                  disabled={!active}
                  onClick={() => {
                    strike();
                    setActive(false);
                  }}
                >
                  HIT
                </button>
              )}
              <button
                onClick={() => {
                  setCasts(0);
                  setCooldown(0);
                  setActive(false);
                }}
              >
                RESET
              </button>
            </div>
          </>
        )}
        <footer>
          <button disabled={step === 0} onClick={() => setStep((v) => v - 1)}>
            BACK
          </button>
          {step < 3 ? (
            <button
              className="game-primary"
              onClick={() => {
                if (step === 2) setHeat(0);
                setStep((v) => v + 1);
              }}
            >
              NEXT
            </button>
          ) : (
            <button className="game-primary" onClick={onPractice}>
              PRACTICE
            </button>
          )}
        </footer>
      </section>
    </div>
  );
}
