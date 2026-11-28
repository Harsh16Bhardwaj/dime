import type { ControlInput, MatchConfig, MatchSnapshot } from "./contracts";
import { createMatch } from "./physics";
import { TUNING } from "./tuning";
export interface Replay {
  version: 1;
  config: MatchConfig;
  frames: Readonly<Record<string, ControlInput>>[];
}
/** Headless deterministic replay on this installed Rapier build, not a cross-platform bit-exact guarantee. */
export function replayHeadless(replay: Replay): MatchSnapshot {
  if (replay.version !== 1) throw new Error("Unsupported replay version");
  const engine = createMatch(replay.config);
  try {
    for (const frame of replay.frames)
      engine.step(TUNING.fixedDtSeconds, frame);
    return engine.snapshot();
  } finally {
    engine.dispose();
  }
}
