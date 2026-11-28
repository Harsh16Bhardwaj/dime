import { beforeAll, it, expect } from "vitest";
import { RemoteSession } from "../src/services/online";
import { createMatch3D, initPhysics3D } from "../src/engine/physics3d";
import { familyBuild } from "../src/domain/families";
import { CATALOGUE_VERSION } from "../src/domain/catalogue";
import { TUNING } from "../src/engine/tuning";
beforeAll(initPhysics3D);
it("buffers uneven arrivals and bounds extrapolation without altering authoritative positions", () => {
  const e = createMatch3D({
    engineVersion: "3d-1",
    seed: 4,
    catalogueVersion: CATALOGUE_VERSION,
    tuningVersion: TUNING.version,
    builds: [familyBuild("razor"), familyBuild("gyro")],
  });
  try {
    let now = 0;
    const snap = e.snapshot();
    snap.blades[0].xM = 0;
    const r = new RemoteSession(
      "test",
      0,
      e.config,
      snap,
      () => {},
      () => now,
    );
    now = 120;
    const next = structuredClone(snap);
    next.tick = 12;
    next.blades[0].xM = 1;
    next.blades[0].vxMps = 1;
    r.update(next);
    now = 180;
    r.advance(0.016, { x: 0, z: 0, discharge: false }, () => {});
    const x =
      r.renderPrevious!.blades[0].xM +
      (r.renderCurrent!.blades[0].xM - r.renderPrevious!.blades[0].xM) *
        r.renderAlpha;
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(1);
    now = 1500;
    r.advance(0.016, { x: 0, z: 0, discharge: false }, () => {});
    expect(r.renderCurrent!.blades[0].xM).toBeCloseTo(1.1);
    expect(r.current.blades[0].xM).toBe(1);const stale=structuredClone(next);stale.tick=5;stale.blades[0].xM=999;r.update(stale);expect(r.current.blades[0].xM).toBe(1);
    expect(r.network.snapshotAgeMs).toBe(1380);
  } finally {
    e.dispose();
  }
});
it("retains a one-frame power action in all later packets so gateway coalescing cannot erase it", () => {
  const e = createMatch3D({
    engineVersion: "3d-1",
    seed: 4,
    catalogueVersion: CATALOGUE_VERSION,
    tuningVersion: TUNING.version,
    builds: [familyBuild("razor"), familyBuild("gyro")],
  });
  try {
    const packets: Record<string, unknown>[] = [];
    const r = new RemoteSession("test", 0, e.config, e.snapshot(), (v) =>
      packets.push(v as Record<string, unknown>),
    );
    r.advance(0.02, { x: 0, z: 0, discharge: true }, () => {});
    r.advance(0.02, { x: 0, z: 0, discharge: false }, () => {});
    r.advance(0.04, { x: 1, z: 0, discharge: false }, () => {});
    expect(packets).toHaveLength(2);
    expect(packets[0].powerSeq).toBe(1);
    expect(packets[1].powerSeq).toBe(1);
  } finally {
    e.dispose();
  }
});
