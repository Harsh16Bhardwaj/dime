import { beforeAll, expect, it } from "vitest";
import {
  STARTER,
  CHALLENGER,
  CATALOGUE_VERSION,
} from "../src/domain/catalogue";
import { initPhysics, createMatch } from "../src/engine/physics";
import { PracticeSession } from "../src/engine/session";
import { TUNING } from "../src/engine/tuning";
import { ZERO_INPUT } from "../src/engine/input";
import { botInput } from "../src/engine/bots";
import { replayHeadless } from "../src/engine/replay";
beforeAll(() => initPhysics());
const config = {
  seed: 42,
  catalogueVersion: CATALOGUE_VERSION,
  tuningVersion: TUNING.version,
  builds: [STARTER, CHALLENGER],
};
it("pauses without catch-up, samples the HUD at 15 Hz, records actual inputs and clears each disposed world", () => {
  for (let run = 0; run < 10; run++) {
    const session = new PracticeSession(config);
    let published = 0;
    for (let i = 0; i < 60; i++)
      session.advance(1 / 60, ZERO_INPUT, () => published++);
    expect(published).toBe(15);
    expect(session.current.tick).toBe(60);
    session.setPaused(true, "Hidden");
    const paused = structuredClone(session.current);
    session.advance(60, ZERO_INPUT, () => published++);
    expect(session.current).toEqual(paused);
    session.setPaused(false);
    session.advance(1 / 60, ZERO_INPUT, () => published++);
    expect(session.current.tick).toBe(61);
    const replay = session.exportReplay();
    expect(replay.frames).toHaveLength(61);
    expect(replayHeadless(replay)).toEqual(session.current);
    session.dispose();
    session.advance(1, ZERO_INPUT, () => published++);
    expect(() => session.engine.snapshot()).toThrow();
    session.dispose();
  }
});
it("playback ignores live controls and stops safely at the end of a partial recording", () => {
  const live = new PracticeSession(config);
  for (let i = 0; i < 30; i++) live.advance(1 / 60, ZERO_INPUT, () => {});
  const playback = new PracticeSession(config, live.exportReplay());
  for (let i = 0; i < 31; i++)
    playback.advance(1 / 60, { x: 1, z: 1, discharge: true }, () => {});
  expect(playback.current).toEqual(live.current);
  expect(playback.paused).toBe(true);
  expect(playback.pauseReason).toBe("Replay complete");
  live.dispose();
  playback.dispose();
});
it("calibrates idle lifetime and records a full seeded bot practice with bounded real state", () => {
  const idle = createMatch({
    ...config,
    builds: [STARTER, STARTER],
    initial: [
      { xM: -0.25, zM: 0, vxMps: 0, vzMps: 0 },
      { xM: 0.25, zM: 0, vxMps: 0, vzMps: 0 },
    ],
  });
  const start = performance.now();
  let idleSeconds = 0;
  try {
    for (let n = 0; n < 5400 && !idle.snapshot().result; n++)
      idle.step(1 / 60, {});
    const s = idle.snapshot();
    idleSeconds = s.tick / 60;
    expect(s.blades.every((b) => b.eliminatedBy === "spin-out")).toBe(true);
    expect(idleSeconds).toBeGreaterThan(35);
    expect(idleSeconds).toBeLessThan(85);
  } finally {
    idle.dispose();
  }
  const e = createMatch(config);
  let maxSpeed = 0,
    contacts = 0;
  let finish;
  try {
    for (let i = 0; i < 5400; i++) {
      const snap = e.snapshot();
      if (snap.result) break;
      e.step(1 / 60, {
        player: botInput(snap, "player", 42),
        rival: botInput(snap, "rival", 42),
      });
      for (const b of e.snapshot().blades)
        maxSpeed = Math.max(maxSpeed, Math.hypot(b.vxMps, b.vzMps));
      contacts += e
        .drainEvents()
        .filter((event) => event.type === "contact").length;
    }
    finish = e.snapshot();
    expect(finish.result).not.toBeNull();
    expect(maxSpeed).toBeLessThan(2);
    expect(contacts).toBeGreaterThan(0);
  } finally {
    e.dispose();
  }
  console.info(
    JSON.stringify({
      idleSpinOutSeconds: idleSeconds,
      botVsBotSeconds: finish.tick / 60,
      result: finish.result,
      maxSpeedMps: maxSpeed,
      contacts,
      headlessScenarioTotalMs: performance.now() - start,
    }),
  );
});
