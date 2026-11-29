import { it, expect } from "vitest";
import {
  createPower,
  powerStatus,
  activatePower,
  addHeat,
} from "../src/engine/powers";
import { familyBuild } from "../src/domain/families";
import { powerFeedback, dashAvailable } from "../src/domain/combatFeedback";
import type { BladeState } from "../src/engine/contracts";
function state(s: ReturnType<typeof createPower>, t: number, grounded = true) {
  return {
    active: true,
    chargeJ: s.reserve,
    powerStatus: powerStatus(s, t, grounded),
    powerPhase: s.phase,
    strain: s.strain,
    dashReady: 1,
    pose: { grounded },
  } as BladeState;
}
it("counter feedback explains arming and finite reserves using real engine transitions", () => {
  const build = familyBuild("vector"),
    p = createPower(build);
  expect(powerFeedback(state(p, 0), build).hint).toMatch(/^WAIT/);
  expect(activatePower(p, 6, true)).toBe(true);
  expect(powerFeedback(state(p, 6), build).hint).toBe("TAKE A HIT");
  expect(powerFeedback(state(p, 6), build).uses).toBe(
    Math.floor((p.reserve + 1e-9) / p.family.power.costJ),
  );
});
it("heat and grip feedback follows actual power eligibility and dash restrictions", () => {
  const b = familyBuild("hammer"),
    p = createPower(b);
  expect(powerFeedback(state(p, 7, false), b).hint).toBe("LAND FIRST");
  addHeat(p, 100);
  expect(powerFeedback(state(p, 7), b).hint).toBe("COAST TO COOL");
  expect(dashAvailable(state(p, 7))).toBe(false);
  expect(dashAvailable({ ...state(p, 7), strain: 0 })).toBe(true);
  expect(dashAvailable({ ...state(p, 7, false), strain: 0 })).toBe(false);
  expect(dashAvailable({ ...state(p, 7), strain: 0, active: false })).toBe(
    false,
  );
  p.reserve = 0;
  p.latched = false;
  p.strain = 0;
  expect(powerFeedback(state(p, 7), b).hint).toBe("CORE SPENT");
});
