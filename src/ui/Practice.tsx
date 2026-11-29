import { PowerReadout } from "./PowerReadout";
import { dashAvailable, powerFeedback } from "../domain/combatFeedback";
import { discAbility } from "../domain/discs";
import type { ArenaId } from "../engine/arenas";
import { physics3DDiagnostics } from "../engine/physics3d";
import { FightHud } from "./FightHud";
import { familyBuild } from "../domain/families";
import { useCallback, useEffect, useRef, useState } from "react";
import { CATALOGUE_VERSION } from "../domain/catalogue";
import type { BladeBuild } from "../domain/catalogue";
import {
  keyboardInput,
  cameraRelative,
  normalizeInput,
  ZERO_INPUT,
} from "../engine/input";
import type {
  ControlInput,
  MatchSnapshot,
  GameEvent,
} from "../engine/contracts";
import type { LocalProfile } from "../domain/economy";
import type { MatchConfig } from "../engine/contracts";
import { ArenaAudio } from "./audio";
import { physicsDiagnostics, initPhysics } from "../engine/physics";
import { PracticeSession } from "../engine/session";
import type { Replay } from "../engine/replay";
import { deriveBuild } from "../domain/build";
import { History } from "./History";
import { TUNING } from "../engine/tuning";
import { Scene } from "./Scene";
export interface PracticeReport {
  snapshot: MatchSnapshot;
  replay: Replay;
  history: MatchSnapshot[];
  events: GameEvent[];
  mode?: "practice" | "career";
  matchId?: string;
  profileId?: string;
  isReplay?: boolean;
}
interface Props {
  arenaId?: ArenaId;
  rivalStyle?: "raider" | "warden" | "wisp";
  quality: "auto" | "low";
  reducedMotion: boolean;
  onMetrics: (calls: number, triangles: number) => void;
  onResult: (report: PracticeReport) => void;
  build: BladeBuild;
  mode?: "practice" | "career";
  profile?: LocalProfile;
  register?: (config: MatchConfig) => Promise<string>;
  muted?: boolean;
  volume?: number;
  autoLaunch?: boolean;
  initialFormat?: 2 | 4;
  onActiveChange?: (active: boolean) => void;
  onExit?: () => void;
}
const controlledKeys = new Set([
  "Space",
  "ShiftLeft",
  "ShiftRight",
  "KeyQ",
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
]);
export function Practice({
  quality,
  reducedMotion,
  onMetrics,
  onResult,
  build,
  mode = "practice",
  profile,
  register,
  muted = true,
  volume = 0.4,
  autoLaunch = false,
  initialFormat = 2,
  onActiveChange,
  onExit,
  arenaId,
  rivalStyle = "raider",
}: Props) {
  const [ready, setReady] = useState(false),
    [error, setError] = useState(""),
    [session, setSession] = useState<PracticeSession | null>(null),
    [hud, setHud] = useState<MatchSnapshot | null>(null),
    [pause, setPause] = useState(""),
    [seed, setSeed] = useState("42"),
    [power] = useState(0.9),
    [aim] = useState(0),
    [debug, setDebug] = useState(false),
    [scenario, setScenario] = useState("standard"),
    [format, setFormat] = useState<2 | 4>(initialFormat),
    [countdown, setCountdown] = useState(0),
    [launching, setLaunching] = useState(false);
  const [sensitivity, setSensitivity] = useState(() =>
    Number(localStorage.getItem("dime-sensitivity") ?? 1),
  );
  const sensitivityRef = useRef(sensitivity);
  sensitivityRef.current = sensitivity;
  const pendingDash = useRef(false),
    [bracePointer, setBracePointer] = useState(false),
    braceRef = useRef(false),
    pendingPower = useRef(false),
    booted = useRef(false),
    resultTimer = useRef<number | null>(null);
  const audio = useRef(new ArenaAudio()),
    countdownTimer = useRef<number | null>(null),
    epoch = useRef(0),
    metadata = useRef(
      new WeakMap<
        PracticeSession,
        { mode: "practice" | "career"; matchId: string; profileId?: string }
      >(),
    );
  useEffect(() => {
    audio.current.configure(muted, volume);
  }, [muted, volume]);
  const active = useRef<PracticeSession | null>(null),
    dischargePointer = useRef<number | null>(null),
    keys = useRef(new Set<string>()),
    analog = useRef<ControlInput>(ZERO_INPUT),
    saved = useRef<Replay | undefined>(undefined),
    notified = useRef<PracticeSession | null>(null);
  const [stick, setStick] = useState({ x: 0, z: 0 });
  const pointer = useRef<number | null>(null);
  const clear = useCallback(() => {
    pendingDash.current = false;
    braceRef.current = false;
    setBracePointer(false);
    pendingPower.current = false;
    dischargePointer.current = null;
    keys.current.clear();
    analog.current = ZERO_INPUT;
    pointer.current = null;
    setStick({ x: 0, z: 0 });
  }, []);
  const halt = useCallback(
    (reason: string) => {
      clear();
      if (countdownTimer.current !== null)
        window.clearInterval(countdownTimer.current);
      countdownTimer.current = null;
      setCountdown(0);
      audio.current.silence();
      const s = active.current;
      if (s && !s.current.result) {
        s.setPaused(true, reason);
        setPause(reason);
      }
    },
    [clear],
  );
  useEffect(() => {
    let canceled = false;
    initPhysics()
      .then(() => {
        if (!canceled) setReady(true);
      })
      .catch((e) => {
        if (!canceled) setError(String(e));
      });
    return () => {
      canceled = true;
      epoch.current++;
      if (countdownTimer.current !== null)
        window.clearInterval(countdownTimer.current);
      if (resultTimer.current !== null)
        window.clearTimeout(resultTimer.current);
      audio.current.dispose();
      active.current?.dispose();
      active.current = null;
      onActiveChange?.(false);
    };
  }, []);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.closest("input,select,textarea,a") ||
        (target.closest("button") &&
          !/^(Key[WASDQ]|ShiftLeft|ShiftRight|Escape)$/.test(e.code)) ||
        !active.current ||
        active.current.paused ||
        active.current.current.result
      )
        return;
      if (controlledKeys.has(e.code)) {
        e.preventDefault();
        if (
          (e.code === "ShiftLeft" || e.code === "ShiftRight") &&
          !keys.current.has(e.code)
        )
          pendingDash.current = true;
        if (e.code === "Space" && !keys.current.has(e.code))
          pendingPower.current = true;
        keys.current.add(e.code);
      }
      if (e.code === "Escape") {
        e.preventDefault();
        halt("Paused");
      }
    };
    const up = (e: KeyboardEvent) => {
      keys.current.delete(e.code);
    };
    const blur = () => halt("Focus lost — resume when ready");
    const hidden = () => {
      if (document.hidden) halt("Tab hidden — resume when ready");
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", hidden);
      keys.current.clear();
      analog.current = ZERO_INPUT;
    };
  }, [halt]);
  const launch = async (replay?: Replay) => {
    const requestEpoch = ++epoch.current;
    if (countdownTimer.current !== null)
      window.clearInterval(countdownTimer.current);
    countdownTimer.current = null;
    setCountdown(0);
    setLaunching(true);
    if (!ready) {
      setLaunching(false);
      return;
    }
    try {
      const value = Number(seed);
      if (!Number.isInteger(value) || value < 0 || value > 0xffffffff)
        throw new Error("Use a whole-number seed from 0 to 4294967295.");
      const config: MatchConfig = replay?.config ?? {
        engineVersion: "3d-1",
        arenaId,
        rivalStyle,
        seed: value,
        catalogueVersion: CATALOGUE_VERSION,
        tuningVersion: TUNING.version,
        builds:
          format === 4
            ? [
                build,
                familyBuild("razor"),
                familyBuild("gyro"),
                familyBuild("bulwark"),
              ]
            : [
                build,
                familyBuild(
                  rivalStyle === "warden"
                    ? "bulwark"
                    : rivalStyle === "wisp"
                      ? "gyro"
                      : "razor",
                ),
              ],
        ...(mode === "career" || scenario === "standard"
          ? {}
          : {
              initial: [
                {
                  xM: -0.28,
                  zM: 0,
                  vxMps: 0.8,
                  vzMps: 0,
                  spinEnergyJ:
                    0.5 *
                    deriveBuild(build).axialInertiaKgM2 *
                    (((scenario === "early"
                      ? 10000
                      : scenario === "strike"
                        ? 6800
                        : 3000) *
                      Math.PI) /
                      30) **
                      2,
                },
                { xM: 0.28, zM: 0, vxMps: -0.8, vzMps: 0 },
              ],
            }),
        launches: [
          { power, aimRad: (aim * Math.PI) / 180 },
          {
            power: 0.9,
            aimRad:
              (format === 4 ? Math.PI / 2 : Math.PI) +
              ((value % 17) - 8) * 0.016,
          },
          ...(format === 4
            ? [
                { power: 0.9, aimRad: Math.PI },
                { power: 0.9, aimRad: (3 * Math.PI) / 2 },
              ]
            : []),
        ],
      };
      let matchId: string = crypto.randomUUID();
      await audio.current.unlock().catch(() => {
        /* Audio availability does not block a battle. */
      });
      if (!replay && mode === "career") {
        if (!profile || !register)
          throw new Error("Choose a local profile before battling.");
        matchId = await register(config);
      }
      if (requestEpoch !== epoch.current) return;
      const next = new PracticeSession(config, replay);
      metadata.current.set(next, { mode, matchId, profileId: profile?.id });
      next.setPaused(true, "Launch countdown");
      if (active.current && !active.current.replay)
        saved.current = active.current.exportReplay();
      active.current?.dispose();
      active.current = next;
      onActiveChange?.(true);
      notified.current = null;
      clear();
      setError("");
      setSession(next);
      setHud(next.current);
      setPause("");
      audio.current.reset();
      audio.current.tone(330);
      setCountdown(3);
      let remaining = 3;
      countdownTimer.current = window.setInterval(() => {
        if (requestEpoch !== epoch.current) return;
        remaining--;
        setCountdown(remaining);
        audio.current.tone(remaining ? 330 + (3 - remaining) * 110 : 880, 0.1);
        if (remaining <= 0) {
          if (countdownTimer.current !== null)
            window.clearInterval(countdownTimer.current);
          countdownTimer.current = null;
          next.setPaused(false);
        }
      }, 1000);
      // Return keyboard focus to the game rather than the launch button or sliders.
      (document.activeElement as HTMLElement | null)?.blur();
    } catch (e) {
      setError((e as Error).message ?? String(e));
      onActiveChange?.(false);
    } finally {
      if (requestEpoch === epoch.current) setLaunching(false);
    }
  };
  useEffect(() => {
    if (ready && autoLaunch && !booted.current) {
      booted.current = true;
      void launch();
    }
  }, [ready]);
  const publish = useCallback(
    (state: MatchSnapshot) => {
      setHud(state);
      const s = active.current;
      if (!s) return;
      if (s.paused) setPause(s.pauseReason);
      if (state.result && notified.current !== s) {
        notified.current = s;
        if (!s.replay) saved.current = s.exportReplay();
        const completedReport: PracticeReport = {
          snapshot: state,
          replay: s.exportReplay(),
          history: structuredClone(s.history),
          events: structuredClone(s.events),
          ...metadata.current.get(s),
          isReplay: !!s.replay,
        };
        resultTimer.current = window.setTimeout(
          () => onResult(completedReport),
          1600,
        );
        clear();
      }
    },
    [onResult, clear],
  );
  const getInput = useCallback(() => {
    const k = keyboardInput(keys.current),
      dash = pendingDash.current;
    pendingDash.current = false;
    const queued = pendingPower.current;
    pendingPower.current = false;
    return {
      ...cameraRelative(
        normalizeInput(
          (k.x + analog.current.x) * sensitivityRef.current,
          (k.z + analog.current.z) * sensitivityRef.current,
        ),
      ),
      dash,
      brace: keys.current.has("KeyQ") || braceRef.current,
      discharge:
        queued ||
        keys.current.has("Space") ||
        dischargePointer.current !== null,
    };
  }, []);
  const moveStick = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect(),
      radius = rect.width * 0.34;
    const next = normalizeInput(
      (e.clientX - rect.left - rect.width / 2) / radius,
      (e.clientY - rect.top - rect.height / 2) / radius,
      0.12,
    );
    analog.current = next;
    setStick(next);
  };
  const download = () => {
    const replay = active.current?.exportReplay() ?? saved.current;
    if (!replay) return;
    const blob = new Blob([JSON.stringify(replay)], {
        type: "application/json",
      }),
      url = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = url;
    a.download = `spinforge-seed-${replay.config.seed}-replay.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const result = hud?.result,
    player = hud?.blades[0],
    powerName = discAbility(session?.engine.config.builds[0] ?? build).name;
  return (
    <section
      className={`practice-section ${session && !result ? "playing" : "setup"}`}
    >
      <div className="launch-settings">
        <label>
          Match
          <select
            aria-label="Arena format"
            value={format}
            onChange={(e) => setFormat(Number(e.target.value) as 2 | 4)}
          >
            <option value="2">1 vs 1</option>
            <option value="4">Four-top free-for-all</option>
          </select>
        </label>
        {mode === "practice" && (
          <label>
            Scenario
            <select
              aria-label="Practice fixture"
              value={scenario}
              onChange={(e) => setScenario(e.target.value)}
            >
              <option value="standard">Standard launch</option>
              <option value="early">Early overdrive · 10,000 RPM</option>
              <option value="strike">Pre-impact strike · 6,800 RPM</option>
              <option value="recovery">Cool recovery · 3,000 RPM</option>
            </select>
          </label>
        )}
        <div>
          <p className="eyebrow">
            {mode === "career"
              ? "BATTLE / OWNED EQUIPMENT"
              : "PRACTICE / NO REWARDS"}
          </p>
          <h2>Arena</h2>
        </div>
        <label>
          Seed
          <input
            aria-label="Match seed"
            value={seed}
            inputMode="numeric"
            onChange={(e) => setSeed(e.target.value)}
          />
        </label>
        <button
          className="button primary"
          disabled={!ready || launching || countdown > 0}
          onClick={() => launch()}
        >
          {ready ? (session ? "Restart" : "Launch") : "Loading physics…"}
        </button>
      </div>
      {error && (
        <div className="game-scrim">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-label="Unable to launch"
            className="game-dialog launch-error"
          >
            <h2>Unable to launch</h2>
            <p>{error}</p>
            <button
              autoFocus
              className="game-primary"
              onClick={() => {
                setError("");
                onExit?.();
              }}
            >
              Okay
            </button>
          </section>
        </div>
      )}
      <div className="practice-stage">
        <FightHud
          snapshot={hud}
          builds={
            session?.engine.config.builds ?? [build, familyBuild("razor")]
          }
          paused={!!pause}
        />
        <div className="practice-canvas">
          <Scene
            key={session ? "live" : "ready"}
            mode="arena"
            quality={quality}
            reducedMotion={reducedMotion}
            onMetrics={onMetrics}
            practice={session ?? undefined}
            input={getInput}
            onHud={publish}
            audio={audio.current}
            onContextLost={() => halt("Graphics interrupted — reload the view")}
          />
        </div>
        {countdown > 0 && (
          <div className="practice-overlay launch-countdown" role="status">
            <div className="ripcord">
              <span>◆</span>
              <i />
            </div>
            <p className="eyebrow">READY YOUR BLADE</p>
            <strong>{countdown}</strong>
            <p>Launch in {countdown}…</p>
          </div>
        )}
        {!session && (
          <div className="practice-overlay">
            <p className="eyebrow">READY</p>
            <h2>Arena</h2>
            <p>
              Launch your blade.
              <br />
              Steer with WASD, arrows or the analog pad.
            </p>
          </div>
        )}
        {pause && !result && !countdown && (
          <div
            className="practice-overlay pause-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Match paused"
          >
            <h2>Paused</h2>
            <p>{pause === "Paused" ? "" : pause}</p>
            <div className="pause-power">
              <strong>{powerName}</strong>
              <span>
                {
                  discAbility(session?.engine.config.builds[0] ?? build)
                    .description
                }
              </span>
              <small>
                {
                  powerFeedback(
                    player,
                    session?.engine.config.builds[0] ?? build,
                  ).uses
                }{" "}
                uses left · Core does not refill this round.
              </small>
            </div>
            <div className="pause-guide">
              <span>
                <b>STEER</b>WASD / joystick
              </span>
              <span>
                <b>POWER</b>Tap Space
              </span>
              <span>
                <b>DASH</b>Shift + direction
              </span>
              <span>
                <b>BRACE</b>Hold Q
              </span>
            </div>
            <button
              className="button primary"
              aria-label="Resume match"
              onClick={() => {
                clear();
                session?.setPaused(false);
                setPause("");
                (document.activeElement as HTMLElement | null)?.blur();
              }}
            >
              RESUME
            </button>
            <button className="pause-exit" onClick={onExit}>
              ARENA
            </button>
          </div>
        )}
        {result && (
          <div className="practice-overlay result-overlay" role="status">
            <p className="eyebrow">
              {session?.replay
                ? "REPLAY"
                : mode === "career"
                  ? "BATTLE"
                  : "PRACTICE"}
            </p>
            <h2>
              {result.winnerId === "player"
                ? "VICTORY"
                : result.winnerId
                  ? "DEFEAT"
                  : "DRAW"}
            </h2>
            <p>
              {result.reason.replaceAll("-", " ").toUpperCase()} ·{" "}
              {(result.tick / 60).toFixed(1)}s
            </p>
            <div>
              <button className="button primary" onClick={() => launch()}>
                Rematch
              </button>
              <button
                className="button secondary"
                onClick={() => {
                  const replay = saved.current;
                  if (replay) launch(replay);
                }}
              >
                Replay inputs
              </button>
              <a href="#results" className="button secondary">
                View results
              </a>
            </div>
          </div>
        )}
      </div>
      <label className="sensitivity-control">
        Sensitivity{" "}
        <input
          aria-label="Steering sensitivity"
          type="range"
          min="0.4"
          max="1.6"
          step="0.1"
          value={sensitivity}
          onChange={(e) => {
            setSensitivity(Number(e.target.value));
            localStorage.setItem("dime-sensitivity", e.target.value);
          }}
        />
      </label>
      <div className="practice-controls">
        <div
          className="joystick"
          role="group"
          aria-label="Analog steering pad. Keyboard alternative: WASD or arrows."
          onPointerDown={(e) => {
            if (!session || pause || result || session.replay) return;
            pointer.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            moveStick(e);
            e.preventDefault();
          }}
          onPointerMove={moveStick}
          onPointerUp={(e) => {
            if (pointer.current === e.pointerId) {
              analog.current = ZERO_INPUT;
              pointer.current = null;
              setStick({ x: 0, z: 0 });
              if (e.currentTarget.hasPointerCapture(e.pointerId))
                e.currentTarget.releasePointerCapture(e.pointerId);
            }
          }}
          onPointerCancel={() => {
            analog.current = ZERO_INPUT;
            pointer.current = null;
            setStick({ x: 0, z: 0 });
          }}
          onLostPointerCapture={() => {
            analog.current = ZERO_INPUT;
            pointer.current = null;
            setStick({ x: 0, z: 0 });
          }}
        >
          <span className="joystick-cross">＋</span>
          <span
            className="joystick-knob"
            style={{
              transform: `translate(${stick.x * 36}px,${stick.z * 36}px)`,
            }}
          />
        </div>
        <div className="control-copy">
          <div className="wasd-keys">
            <kbd>W</kbd>
            <span>
              <kbd>A</kbd>
              <kbd>S</kbd>
              <kbd>D</kbd>
            </span>
          </div>
          <strong>WASD / arrows to steer</strong>
          <p>
            Force-based movement. Release to coast. Escape pauses.
            <br />
            Tap Space to activate your core power.
          </p>
        </div>
        <PowerReadout
          blocked={
            result
              ? "ROUND OVER"
              : pause
                ? "PAUSED"
                : session?.replay
                  ? "REPLAY"
                  : undefined
          }
          state={player}
          build={session?.engine.config.builds[0] ?? build}
        />
        <button
          className={`discharge-button ${(player?.dischargeReady ?? 0) >= 0.999 && (player?.chargeJ ?? 0) > 0 && !player?.limiter ? "charged" : ""}`}
          style={
            {
              "--charge": `${(player?.dischargeReady ?? 0) * 360}deg`,
            } as React.CSSProperties
          }
          aria-label="Activate power"
          title={
            discAbility(session?.engine.config.builds[0] ?? build).description
          }
          disabled={
            !session ||
            !!pause ||
            !!result ||
            !!session.replay ||
            (!!player && (!player.active || player.powerStatus !== "READY"))
          }
          onPointerDown={(e) => {
            if (dischargePointer.current !== null) return;
            pendingPower.current = true;
            dischargePointer.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            e.preventDefault();
          }}
          onPointerUp={(e) => {
            if (dischargePointer.current === e.pointerId)
              dischargePointer.current = null;
          }}
          onPointerCancel={() => {
            dischargePointer.current = null;
          }}
          onLostPointerCapture={() => {
            dischargePointer.current = null;
          }}
          onKeyDown={(e) => {
            if (e.code === "Space" || e.code === "Enter") {
              e.preventDefault();
              if (!keys.current.has("Space")) pendingPower.current = true;
              keys.current.add("Space");
            }
          }}
          onKeyUp={(e) => {
            if (e.code === "Space" || e.code === "Enter")
              keys.current.delete("Space");
          }}
          onBlur={() => {
            keys.current.delete("Space");
            dischargePointer.current = null;
          }}
        >
          <span className="power-symbol">◈</span>
          <b>{powerName}</b>
          <small>
            {
              powerFeedback(player, session?.engine.config.builds[0] ?? build)
                .status
            }
          </small>
          <kbd>SPACE</kbd>
        </button>
        <div className="tactic-controls">
          <button
            aria-label="Dash"
            title="Direction + Shift"
            disabled={
              !session ||
              !!pause ||
              !!result ||
              !!session.replay ||
              !dashAvailable(player)
            }
            onClick={(e) => {
              pendingDash.current = true;
              e.currentTarget.blur();
            }}
          >
            DASH
          </button>
          <button
            aria-label="Brace"
            aria-pressed={bracePointer || player?.tactic === "brace"}
            disabled={
              !session ||
              !!pause ||
              !!result ||
              !!session.replay ||
              !player?.active
            }
            onPointerDown={(e) => {
              braceRef.current = true;
              setBracePointer(true);
              e.currentTarget.setPointerCapture(e.pointerId);
              e.preventDefault();
            }}
            onPointerUp={() => {
              braceRef.current = false;
              setBracePointer(false);
            }}
            onPointerCancel={() => {
              braceRef.current = false;
              setBracePointer(false);
            }}
            onLostPointerCapture={() => {
              braceRef.current = false;
              setBracePointer(false);
            }}
            onKeyDown={(e) => {
              if (e.key === " " || e.key === "Enter") {
                e.preventDefault();
                braceRef.current = true;
                setBracePointer(true);
              }
            }}
            onKeyUp={() => {
              braceRef.current = false;
              setBracePointer(false);
            }}
            onBlur={() => {
              braceRef.current = false;
              setBracePointer(false);
            }}
          >
            BRACE
          </button>
        </div>
        <div className="practice-buttons">
          <button
            disabled={!session || !!result}
            onClick={() => {
              if (pause) {
                clear();
                session?.setPaused(false);
                setPause("");
                (document.activeElement as HTMLElement | null)?.blur();
              } else halt("Paused");
            }}
          >
            {pause ? "Resume" : "Pause"}
          </button>
          <button disabled={!session} onClick={download}>
            REPLAY
          </button>
          <button
            aria-pressed={debug}
            onClick={(e) => {
              setDebug(!debug);
              e.currentTarget.blur();
            }}
          >
            STATS
          </button>
        </div>
      </div>
      {debug && hud && (
        <div className="telemetry">
          <p className="eyebrow">
            ACTUAL ENGINE STATE / TICK {hud.tick} / 60 HZ
          </p>
          {session && (
            <p
              className="performance-readout"
              data-testid="performance-readout"
            >
              Frame delivery {session.presentation.fps.toFixed(1)} FPS · mean{" "}
              {session.presentation.meanFrameMs.toFixed(2)} ms · p95{" "}
              {session.presentation.p95FrameMs.toFixed(2)} ms · DPR{" "}
              {session.presentation.dpr.toFixed(2)} · simulation mean{" "}
              {(
                session.timing.totalStepMs / Math.max(1, session.timing.steps)
              ).toFixed(3)}{" "}
              ms/tick · max {session.timing.maxStepMs.toFixed(3)} ms ·
              geometries {session.presentation.geometries} · textures{" "}
              {session.presentation.textures} · active worlds{" "}
              {physicsDiagnostics().active + physics3DDiagnostics().active}
            </p>
          )}
          <div className="telemetry-grid">
            {hud.blades.map((b) => (
              <div key={b.id}>
                <strong>{b.id}</strong>
                <pre>
                  {b.pose
                    ? `3D / 240 Hz contact solver\nRPM: ${b.rpm.toFixed(0)}\nPosition: ${b.xM.toFixed(3)}, ${b.pose.yM.toFixed(3)}, ${b.zM.toFixed(3)} m\nTilt: ${((b.pose.tilt * 180) / Math.PI).toFixed(1)}°\nGrounded: ${b.pose.grounded}\nMechanical energy: ${b.mechanicalEnergyJ?.toFixed(4)} J\nAxial spin: ${b.spinEnergyJ.toFixed(4)} J\nCore reserve: ${b.chargeJ.toFixed(3)} J\nCore spent: ${b.ledger.consumedChargeJ.toFixed(3)} J\nCore loss: ${b.ledger.couplingLossJ.toFixed(3)} J\nHeat: ${b.strain?.toFixed(1)}%\nIntegrity: ${b.integrity.toFixed(1)}\nContact: ${b.lastContactSlot ?? "—"}\nImpulse: ${b.lastImpulseNs.toFixed(4)} N·s`
                    : `Input: ${b.inputX.toFixed(2)}, ${b.inputZ.toFixed(2)}\nDrive: ${b.forceX.toFixed(4)}, ${b.forceZ.toFixed(4)} N\nVelocity: ${b.vxMps.toFixed(3)}, ${b.vzMps.toFixed(3)} m/s\nPosition: ${b.xM.toFixed(3)}, ${b.zM.toFixed(3)} m\nSpin energy: ${b.spinEnergyJ.toFixed(5)} J\nInitial: ${b.ledger.initialJ.toFixed(5)} J\nPassive loss: ${b.ledger.passiveLossJ.toFixed(5)} J\nDrive loss: ${b.ledger.driveLossJ.toFixed(5)} J\nLedger error: ${(b.ledger.initialJ + b.ledger.transferredJ - b.ledger.passiveLossJ - b.ledger.driveLossJ - b.ledger.contactLossJ - b.spinEnergyJ).toExponential(2)} J\nContacts: ${b.contacts} / last ${b.lastImpulseNs.toFixed(5)} N·s\nIntegrity: ${b.integrity.toFixed(0)} \nContact loss: ${b.ledger.contactLossJ.toFixed(4)} J\nTransferred: ${b.ledger.transferredJ.toFixed(4)} J\nCore: ${b.chargeJ.toFixed(4)} J\nHeat: ${b.heatC.toFixed(2)} °C\nWobble: ${b.wobble.toFixed(3)}\nStress damage: ${b.stressDamage.toFixed(3)}`}
                </pre>
              </div>
            ))}
          </div>
          <History
            history={session?.history ?? []}
            events={session?.events ?? []}
          />
          <div className="event-log">
            {session?.events.slice(-6).map((e) => (
              <p key={e.id}>
                Tick {e.tick} · {e.type} · {e.participantId ?? "draw"}{" "}
                {e.reason ?? ""}{" "}
                {e.impulseNs !== undefined
                  ? `/ ${e.impulseNs.toFixed(4)} N·s`
                  : ""}
              </p>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
