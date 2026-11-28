import type { DerivedStats } from "../domain/build";
import { coefficients } from "../domain/build";
import { TUNING } from "./tuning";
export function passiveLoss(
  energy: number,
  d: DerivedStats,
  dt: number,
): number {
  const omega = Math.sqrt((2 * energy) / d.axialInertiaKgM2),
    c = coefficients(d.ratings);
  return Math.min(
    energy,
    (c.bearingTorqueNm +
      TUNING.linearSpinDrag * omega +
      c.quadraticDrag * omega * omega) *
      omega *
      dt,
  );
}
/** Conservative positive work includes this drive's acceleration; braking never refunds spin. */
export function budgetDrive(
  fx: number,
  fz: number,
  vx: number,
  vz: number,
  mass: number,
  energy: number,
  dt: number,
) {
  const cost = (scale: number) => {
    const x = fx * scale,
      z = fz * scale;
    return (
      Math.max(
        0,
        (x * vx + z * vz) * dt + ((x * x + z * z) * dt * dt) / (2 * mass),
      ) /
        TUNING.driveEfficiency +
      ((TUNING.steeringLossW * Math.hypot(x, z)) / TUNING.driveMaxForceN) * dt
    );
  };
  let scale = 1;
  if (cost(1) > energy) {
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (cost(mid) > energy) hi = mid;
      else lo = mid;
    }
    scale = lo;
  }
  return {
    fx: fx * scale,
    fz: fz * scale,
    lossJ: Math.min(energy, cost(scale)),
  };
}
