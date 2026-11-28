import { beforeAll, expect, it } from "vitest";
import { createMatch3D, initPhysics3D } from "../src/engine/physics3d";
import { familyBuild } from "../src/domain/families";
import { CATALOGUE_VERSION } from "../src/domain/catalogue";
import { TUNING } from "../src/engine/tuning";
import { botInput } from "../src/engine/bots";

beforeAll(initPhysics3D);
it("keeps pre-contact steering affordable instead of paying torque through a stale world contact", () => {
  const engine = createMatch3D({
    engineVersion: "3d-1",
    seed: 101,
    catalogueVersion: CATALOGUE_VERSION,
    tuningVersion: TUNING.version,
    builds: ["needle", "gyro"].map(familyBuild),
  });
  try {
    const initial = engine.snapshot().blades[0];
    let contacts = 0;
    for (let i = 0; i < 240; i++) {
      const state = engine.snapshot();
      engine.step(1 / 60, {
        player: botInput(state, "player", 101, "raider", "classic"),
        rival: botInput(state, "rival", 101, "raider", "classic"),
      });
      contacts += engine
        .drainEvents()
        .filter((event) => event.type === "contact").length;
    }
    const blade = engine.snapshot().blades[0];
    expect(contacts).toBe(0);
    expect(blade.ledger.driveLossJ).toBeLessThan(initial.spinEnergyJ * 0.15);
    expect(blade.rpm).toBeGreaterThan(initial.rpm * 0.85);
    expect(blade.spinEnergyJ).toBeLessThan(initial.spinEnergyJ);
  } finally {
    engine.dispose();
  }
});
