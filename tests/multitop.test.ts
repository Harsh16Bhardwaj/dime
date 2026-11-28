import { beforeAll, expect, it } from "vitest";
import { CATALOGUE_VERSION, STARTER, PRESETS } from "../src/domain/catalogue";
import { initPhysics, physicsDiagnostics } from "../src/engine/physics";
import { PracticeSession } from "../src/engine/session";
import { replayHeadless } from "../src/engine/replay";
import { ZERO_INPUT } from "../src/engine/input";
import { TUNING } from "../src/engine/tuning";
beforeAll(initPhysics);
const config = { seed: 137, catalogueVersion: CATALOGUE_VERSION, tuningVersion: TUNING.version,
  builds: [STARTER, PRESETS.Attack, PRESETS.Stamina, PRESETS.Tank] };
it("gives all three rivals ordinary input, produces one deterministic four-top result and replays it", () => {
  const initialWorlds = physicsDiagnostics().active;
  const session = new PracticeSession(config);
  try {
    while (!session.current.result) session.advance(1 / 60, ZERO_INPUT, () => {});
    expect(session.current.blades).toHaveLength(4);
    expect(session.events.filter(e => e.type === "result")).toHaveLength(1);
    for (const id of ["rival", "blade-3", "blade-4"]) {
      expect(session.recording.frames.some(f => Math.hypot(f[id].x, f[id].z) > 0)).toBe(true);
      expect(session.current.blades.find(b => b.id === id)!.ledger.driveLossJ).toBeGreaterThan(0);
    }
    expect(replayHeadless(session.exportReplay())).toEqual(session.current);
    expect(session.timing.steps).toBe(session.current.tick);
  } finally { session.dispose(); }
  expect(physicsDiagnostics().active).toBe(initialWorlds);
}, 15000);
it("does not leak a physics world across ten four-top rematches or let presentation metrics alter snapshots", () => {
  const initial = physicsDiagnostics().active;
  for (let n = 0; n < 10; n++) {
    const a = new PracticeSession(config), b = new PracticeSession(config);
    for (let i = 0; i < 60; i++) { a.advance(1 / 60, ZERO_INPUT, () => {}); b.advance(1 / 60, ZERO_INPUT, () => {}); }
    a.presentation.fps = 12; a.presentation.dpr = 1; b.presentation.fps = 120; b.presentation.dpr = 1.5;
    expect(a.current).toEqual(b.current); a.dispose(); b.dispose();
    expect(physicsDiagnostics().active).toBe(initial);
  }
});
