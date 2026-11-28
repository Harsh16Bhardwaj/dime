import type { DerivedStats } from "../domain/build";
import type { BladeState } from "./contracts";
import { TUNING } from "./tuning";
export const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
/** Stored charge is debited only for energy actually delivered to the coupling. */
export function discharge(s: BladeState, d: DerivedStats, held: boolean, dt: number) {
  const wasActive = s.dischargeActive;
  const oldLimiter = s.limiter;
  s.dischargeActive = false;
  s.limiter = "";
  if (!held) s.dischargeRest += dt;
  if (s.heatC >= 100) s.thermalLatched = true;
  if (!held && s.heatC < 85) s.thermalLatched = false;
  const allowed = wasActive || s.dischargeReady >= 1 - 1e-9;
  if (held && s.active && s.integrity > 0 && s.spinEnergyJ > 0) {
    if (!wasActive && s.dischargeReady < 1 - 1e-9) s.limiter = "Charging";
    else if (s.thermalLatched) s.limiter = "thermal cutoff — release and cool below 85°C";
    else if (s.chargeJ <= 1e-12) s.limiter = "empty core";
    else if (!allowed) s.limiter = "release; minimum rest 0.20 s";
    else {
      const heatFactor = 1 - 0.4 * clamp((s.heatC - 55) / 45, 0, 1);
      const health = clamp(s.integrity / s.maxIntegrity, 0, 1);
      const integrityFactor = 0.7 + 0.3 * health;
      const eta = clamp(d.core.efficiency * heatFactor * integrityFactor, 0.35, 0.95);
      const hardJ = 0.5 * d.axialInertiaKgM2 * (TUNING.hardRpm * Math.PI / 30) ** 2;
      const q = Math.min(s.chargeJ, d.core.powerW * heatFactor * integrityFactor * dt,
        Math.max(0, hardJ - s.spinEnergyJ) / eta);
      if (q <= 1e-12) s.limiter = "15,000 RPM hard limiter";
      else {
        s.chargeJ = Math.max(0, s.chargeJ - q);
        s.spinEnergyJ += q * eta;
        s.ledger.transferredJ += q * eta;
        s.ledger.consumedChargeJ += q;
        s.ledger.couplingLossJ += q * (1 - eta);
        s.dischargeActive = true;
        s.dischargeReady = 0;
      }
    }
  }
  if (held) s.dischargeRest = 0;
  s.dischargeHeld = held;
  return { started: !wasActive && s.dischargeActive, stopped: wasActive && !s.dischargeActive,
    limited: !!s.limiter && s.limiter !== oldLimiter };
}
