import { discAbility } from "../domain/discs";
import { useState, useEffect, useRef, useCallback } from "react";
import type { OnlineClient } from "../services/online";
import type { ControlInput, MatchSnapshot } from "../engine/contracts";
import { keyboardInput, cameraRelative, normalizeInput } from "../engine/input";
import { Scene } from "./Scene";
import { FightHud } from "./FightHud";
import { ArenaAudio } from "./audio";
export function NetworkMatch({
  client,
  onExit,
  muted,
  quality,
  reducedMotion,
}: {
  client: OnlineClient;
  onExit: () => void;
  muted: boolean;
  quality: "auto" | "low";
  reducedMotion: boolean;
}) {
  const [sensitivity, setSensitivity] = useState(() =>
      Number(localStorage.getItem("dime-sensitivity") ?? 1),
    ),
    sensitivityRef = useRef(sensitivity);
  sensitivityRef.current = sensitivity;
  const session = client.session!,
    [hud, setHud] = useState<MatchSnapshot>(session.current),
    keys = useRef(new Set<string>()),
    analog = useRef({ x: 0, z: 0 }),
    dash = useRef(false),
    power = useRef(false),
    brace = useRef(false),
    audio = useRef(new ArenaAudio());
  useEffect(() => {
    const a = audio.current;
    a.configure(muted, 0.4);
    void a.unlock();
    return () => a.dispose();
  }, [muted]);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (
        (e.target as HTMLElement).closest("input,textarea") ||
        (e.code === "Space" && !!(e.target as HTMLElement).closest("button")) ||
        document.querySelector(".game-scrim")
      )
        return;
      if (
        [
          "KeyW",
          "KeyA",
          "KeyS",
          "KeyD",
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
          "KeyQ",
          "Space",
          "ShiftLeft",
          "ShiftRight",
        ].includes(e.code)
      ) {
        e.preventDefault();
        if (!keys.current.has(e.code)) {
          if (e.code.startsWith("Shift")) dash.current = true;
          if (e.code === "Space") power.current = true;
        }
        keys.current.add(e.code);
      }
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.code),
      clear = () => {
        keys.current.clear();
        analog.current = { x: 0, z: 0 };
        brace.current = false;
        dash.current = power.current = false;
      };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      clear();
    };
  }, []);
  const input = useCallback((): ControlInput => {
    const keyboard = keyboardInput(keys.current),
      move = cameraRelative(
        normalizeInput(
          (keyboard.x + analog.current.x) * sensitivityRef.current,
          (keyboard.z + analog.current.z) * sensitivityRef.current,
        ),
      );
    const d = dash.current,
      p = power.current;
    dash.current = power.current = false;
    return {
      ...move,
      dash: d,
      discharge: p || keys.current.has("Space"),
      brace: brace.current || keys.current.has("KeyQ"),
    };
  }, []);
  const [leaving, setLeaving] = useState(false);
  const result = hud.result,
    player = hud.blades[0];
  return (
    <section className="network-stage">
      <FightHud
        snapshot={hud}
        builds={session.engine.config.builds}
        names={session.engine.config.playerNames}
      />
      <Scene
        mode="arena"
        practice={session}
        input={input}
        onHud={setHud}
        onMetrics={() => {}}
        quality={quality}
        reducedMotion={reducedMotion}
        audio={audio.current}
      />
      <button
        disabled={!!result && !client.finished}
        className="network-exit"
        onClick={() => {
          if (!result) {
            setLeaving(true);
            window.dispatchEvent(new Event("blur"));
            return;
          }
          client.leave();
          onExit();
        }}
      >
        EXIT
      </button>
      <label className="network-sensitivity">
        SENS
        <input
          type="range"
          aria-label="Steering sensitivity"
          min={0.4}
          max={1.6}
          step={0.1}
          value={sensitivity}
          onChange={(e) => {
            setSensitivity(Number(e.target.value));
            localStorage.setItem("dime-sensitivity", e.target.value);
          }}
        />
      </label>
      <div className="network-controls">
        <div
          className="joystick"
          aria-label="Network steering"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            const r = e.currentTarget.getBoundingClientRect();
            analog.current = normalizeInput(
              (e.clientX - r.x - r.width / 2) / 35,
              (e.clientY - r.y - r.height / 2) / 35,
            );
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              const r = e.currentTarget.getBoundingClientRect();
              analog.current = normalizeInput(
                (e.clientX - r.x - r.width / 2) / 35,
                (e.clientY - r.y - r.height / 2) / 35,
              );
            }
          }}
          onPointerUp={() => {
            analog.current = { x: 0, z: 0 };
          }}
          onPointerCancel={() => {
            analog.current = { x: 0, z: 0 };
          }}
          onLostPointerCapture={() => {
            analog.current = { x: 0, z: 0 };
          }}
        >
          <span>WASD</span>
        </div>
        <div className="network-power-info">
          <strong>{discAbility(session.engine.config.builds[0]).name}</strong>
          <span>
            {discAbility(session.engine.config.builds[0]).description}
          </span>
          {player.powerPhase === "armed" && <b>TAKE A HIT</b>}
        </div>
        <div className="network-actions">
          <button
            disabled={!!result || (player.dashReady ?? 1) < 1}
            onClick={(e) => {
              dash.current = true;
              e.currentTarget.blur();
            }}
          >
            DASH
          </button>
          <button
            aria-pressed={player.tactic === "brace"}
            disabled={!!result}
            onPointerDown={(e) => {
              e.preventDefault();
              brace.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerUp={() => {
              brace.current = false;
            }}
            onLostPointerCapture={() => {
              brace.current = false;
            }}
            onPointerCancel={() => {
              brace.current = false;
            }}
            onKeyDown={(e) => {
              if (e.key === " " || e.key === "Enter") brace.current = true;
            }}
            onKeyUp={() => {
              brace.current = false;
            }}
          >
            BRACE
          </button>
          <button
            aria-label="Power"
            title={discAbility(session.engine.config.builds[0]).description}
            style={{ "--ready": player.dischargeReady } as React.CSSProperties}
            disabled={
              !!result || !player.active || player.powerStatus !== "READY"
            }

            onClick={(e) => {
              power.current = true;
              e.currentTarget.blur();
            }}
          >
            <b>POWER</b>
            <small>{player.powerStatus ?? "WAIT"}</small>
          </button>
        </div>
      </div>
      <div className="network-quality" title="Input acknowledgement round trip">
        {session.network.snapshotAgeMs > 1000
          ? "CONNECTION SLOW"
          : session.network.latencyMs
            ? "NET " + session.network.latencyMs + " ms"
            : "CONNECTING"}
      </div>
      {!client.connected && <div className="network-banner">RECONNECTING</div>}
      {hud.tick === 0 && !result && (
        <div className="network-countdown">
          {session.launchProgress < 0.9
            ? Math.max(1, Math.ceil((1 - session.launchProgress) * 3))
            : "LAUNCH"}
        </div>
      )}
      {result && (
        <div className="practice-overlay">
          <h2>
            {result.winnerId === "player"
              ? "VICTORY"
              : result.winnerId
                ? "DEFEAT"
                : "DRAW"}
          </h2>
          <button
            disabled={!client.finished}
            className="game-primary"
            onClick={() => {
              client.leave();
              onExit();
            }}
          >
            {client.finished ? "ARENA" : "SAVING"}
          </button>
        </div>
      )}
      {leaving && (
        <div className="game-scrim">
          <section
            className="game-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Leave match"
          >
            <h2>LEAVE MATCH?</h2>
            <p>This counts as a loss.</p>
            <button
              className="game-primary"
              onClick={() => {
                client.leave();
                onExit();
              }}
            >
              LEAVE
            </button>
            <button onClick={() => setLeaving(false)}>STAY</button>
          </section>
        </div>
      )}
    </section>
  );
}
