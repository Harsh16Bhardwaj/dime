import type { BladeState } from "../engine/contracts";
import type { BladeBuild } from "./catalogue";
import { powerFor } from "./families";
export function powerFeedback(
  state: BladeState | undefined,
  build: BladeBuild,
) {
  const family = powerFor(build),
    status = state?.powerStatus ?? "WAIT";
  const uses = Math.max(
    0,
    Math.floor(((state?.chargeJ ?? family.coreJ) + 1e-9) / family.power.costJ),
  );
  const hint =
    status === "ARMED"
      ? "TAKE A HIT"
      : status === "TOO HOT" || status === "COOL TO 60%"
        ? "COAST TO COOL"
        : status === "NEED GRIP"
          ? "LAND FIRST"
          : status === "LOW CORE" || status === "CORE EMPTY"
            ? "CORE SPENT"
            : status === "RECOVERING"
              ? "REGAIN CONTROL"
              : status === "ACTIVE"
                ? family.power.kind === "guard_brace" ||
                  family.power.kind === "lock_brace"
                  ? "GUARD ACTIVE"
                  : "POWER ACTIVE"
                : status === "READY"
                  ? "TAP SPACE"
                  : status;
  return {
    hint,
    uses,
    status,
    ready: status === "READY",
    description: family.power.name,
  };
}
export function dashAvailable(state: BladeState | undefined) {
  return (
    !!state?.active &&
    (state.dashReady ?? 0) >= 1 &&
    (state.strain ?? 0) < 80 &&
    state.pose?.grounded !== false
  );
}
