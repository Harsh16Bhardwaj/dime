import { botInput } from "./bots";
import { FixedClock } from "./clock";
import type {
  ControlInput,
  GameEvent,
  MatchConfig,
  MatchSnapshot,
} from "./contracts";
import { createMatch } from "./physics";
import type { Replay } from "./replay";
import { TUNING } from "./tuning";
export class PracticeSession {
  readonly engine;
  readonly recording: Replay;
  readonly replay: Replay | undefined;
  current: MatchSnapshot;
  previous: MatchSnapshot;
  events: GameEvent[] = [];
  history: MatchSnapshot[] = [];
  paused = false;
  pauseReason = "";
  alpha = 0;
  launchProgress = 0;
  readonly timing = { steps: 0, totalStepMs: 0, maxStepMs: 0 };
  presentation = {
    fps: 0,
    meanFrameMs: 0,
    p95FrameMs: 0,
    dpr: 1,
    calls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0,
  };
  private readonly clock = new FixedClock();
  private disposed = false;
  private pendingDischarge = false;
  private pendingDash = false;
  private hitPause = 0;
  private decisions: MatchSnapshot | undefined;
  constructor(config: MatchConfig, replay?: Replay) {
    this.engine = createMatch(config);
    this.current = this.engine.snapshot();
    this.previous = this.current;
    this.recording = { version: 1, config: this.engine.config, frames: [] };
    this.replay = replay;
  }
  setPaused(paused: boolean, reason = "Paused") {
    if (this.disposed) return;
    this.paused = paused;
    this.pendingDischarge = false;
    this.pendingDash = false;
    this.hitPause = 0;
    this.pauseReason = paused ? reason : "";
    this.clock.reset();
    this.previous = this.current;
    this.alpha = 1;
  }
  advance(
    elapsed: number,
    player: ControlInput,
    onHud: (state: MatchSnapshot) => void,
  ) {
    if (this.disposed || this.paused || this.current.result) return;
    this.pendingDischarge ||= player.discharge;
    this.pendingDash ||= !!player.dash;
    if (this.hitPause > 0) {
      this.hitPause = Math.max(0, this.hitPause - elapsed);
      return;
    }
    let changed = false;
    const update = this.clock.advance(elapsed, () => {
      if (this.current.result) return;
      if (!this.decisions || this.current.tick % 30 === 0)
        this.decisions = structuredClone(this.current);
      const effectivePlayer = {
        ...player,
        dash: !!player.dash || this.pendingDash,
        discharge: player.discharge || this.pendingDischarge,
      };
      this.pendingDischarge = false;
      this.pendingDash = false;
      const inputs = this.replay
        ? this.replay.frames[this.current.tick]
        : Object.fromEntries(
            this.current.blades.map((b) => [
              b.id,
              b.id === "player"
                ? effectivePlayer
                : botInput(
                    {
                      ...this.current,
                      blades: this.current.blades.map((other) =>
                        other.id === b.id
                          ? other
                          : (this.decisions?.blades.find(
                              (x) => x.id === other.id,
                            ) ?? other),
                      ),
                    },
                    b.id,
                    this.engine.config.seed,
                    this.engine.config.rivalStyle,
                    this.engine.config.arenaId,
                  ),
            ]),
          );
      if (!inputs) {
        this.setPaused(true, "Replay complete");
        return;
      }
      this.previous = this.current;
      const started = performance.now();
      this.engine.step(TUNING.fixedDtSeconds, inputs);
      const elapsed = performance.now() - started;
      this.timing.steps++;
      this.timing.totalStepMs += elapsed;
      this.timing.maxStepMs = Math.max(this.timing.maxStepMs, elapsed);
      this.current = this.engine.snapshot();
      if (this.current.tick % 15 === 0 || this.current.result)
        this.history.push(this.current);
      this.recording.frames.push(structuredClone(inputs));
      const emitted = this.engine.drainEvents();
      this.events.push(...emitted);
      if (
        this.engine.config.engineVersion === "3d-1" &&
        emitted.some((e) => e.type === "contact" && (e.severity ?? 0) > 0.5)
      )
        this.hitPause = 0.035;
      this.events = this.events.slice(-1000);
      if (this.current.tick % 4 === 0 || this.current.result) changed = true;
    });
    this.alpha = this.current.result ? 1 : update.alpha;
    if (changed || this.paused) onHud(this.current);
  }
  exportReplay(): Replay {
    return structuredClone(this.recording);
  }
  dispose() {
    if (!this.disposed) {
      this.disposed = true;
      this.engine.dispose();
      this.events = [];
      this.clock.reset();
    }
  }
}

export type RenderSession = Pick<
  PracticeSession,
  | "current"
  | "previous"
  | "events"
  | "paused"
  | "pauseReason"
  | "alpha"
  | "launchProgress"
  | "advance"
  | "presentation"
> & {
  renderCurrent?: MatchSnapshot;
  renderPrevious?: MatchSnapshot;
  renderAlpha?: number;
  engine: { config: MatchConfig };
};
