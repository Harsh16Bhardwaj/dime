import { coefficients, type DerivedStats } from "../domain/build";
import type { BladeState } from "./contracts";
import { rpmFromEnergy, TUNING } from "./tuning";
import { clamp } from "./discharge";
/** Arcade retained heat fractions; the spin ledger records the full energy sinks. */
export function thermalStep(s: BladeState, d: DerivedStats, retainedHeatJ: number, dt: number) {
  const c = coefficients(d.ratings);
  s.heatC = Math.max(TUNING.ambientC, s.heatC + 12 * retainedHeatJ
    - d.core.coolingPerSecond * (s.heatC - TUNING.ambientC) * dt);
  s.safeRpm = c.safeRpm * clamp(1 - 0.003 * Math.max(0, s.heatC - 50), 0.7, 1)
    * (0.8 + 0.2 * clamp(s.integrity / s.maxIntegrity, 0, 1));
  const rpm = rpmFromEnergy(s.spinEnergyJ, d.axialInertiaKgM2);
  const overload = Math.max(0, (rpm / s.safeRpm) ** 2 - 1);
  const damage = Math.min(s.integrity, dt * 12 * overload ** 2
    * (1 + 0.7 * clamp((s.heatC - 55) / 45, 0, 1)) * (1 + 0.5 * s.wobble));
  s.integrity -= damage;
  s.stressDamage += damage;
  s.wobble = clamp(s.wobble + overload * dt * 0.16 - c.wobbleRecoveryPerSecond * s.wobble * dt, 0, 1);
  if (s.heatC >= 100) s.thermalLatched = true;
}
