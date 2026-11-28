import { it, expect } from "vitest";
import { createPower, powerStatus, powerStep } from "../src/engine/powers";
import { familyBuild } from "../src/domain/families";
it("explains every power lock instead of displaying misleading READY", () => {
  const p = createPower(familyBuild("razor"));
  expect(powerStatus(p, 0, true)).toBe("WAIT 6s");
  expect(powerStatus(p, 7, true)).toBe("READY");
  expect(powerStatus(p, 7, false)).toBe("NEED GRIP");
  expect(powerStatus(p, 7, true, "dash")).toBe("RECOVERING");
  p.strain = 70;
  expect(powerStatus(p, 7, true)).toBe("TOO HOT");
  p.latched = true;
  expect(powerStatus(p, 7, true)).toBe("COOL TO 60%");
  p.latched = false;
  p.strain = 0;
  p.reserve = 1;
  expect(powerStatus(p, 7, true)).toBe("LOW CORE");
});
it("makes Vector arming explicit and grants its longer counter window without free energy", () => {
  const p = createPower(familyBuild("vector"));
  const before = p.reserve;
  expect(powerStep(p, 7, 1 / 60, true, true).started).toBe(true);
  expect(powerStatus(p, 7, true)).toBe("ARMED");
  expect(p.endAt - 7).toBeCloseTo(1.8);
  expect(p.reserve).toBeLessThan(before);
});
