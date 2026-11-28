import { coefficients, type DerivedStats } from "../domain/build";
import type { BladeState } from "./contracts";
import { clamp } from "./discharge";
export interface ImpactEffect { damage: number; lossJ: number; wobble: number }
export const noImpact = (): ImpactEffect => ({ damage: 0, lossJ: 0, wobble: 0 });
/** Pure snapshot evaluation. Never applies a second translational impulse.
 * Thousands of RPM underresolve lobes: average phase, retain bounded glancing profile. */
export function strike(a: BladeState, ad: DerivedStats, bd: DerivedStats, impulse: number, alignment: number): ImpactEffect {
  const ac = coefficients(ad.ratings), bc = coefficients(bd.ratings);
  const severity = clamp(impulse / 0.035, 0, 2);
  const momentum = Math.sqrt(2 * a.spinEnergyJ * ad.axialInertiaKgM2);
  const spin = clamp(Math.sqrt(momentum / (2e-5 * 8000 * Math.PI / 30)), 0.2, 1.5);
  const geometry = clamp(ad.contactProfile * (0.85 + 0.15 * alignment), 0.7, 1.3);
  const effective = severity * ac.attack * geometry * spin * (1 - bc.defense);
  return { damage: 6 * effective, lossJ: 0.35 * effective,
    wobble: 0.08 * severity / (0.5 + bd.ratings.stability / 50) };
}
export function addImpact(target: ImpactEffect, addition: ImpactEffect) {
  target.damage += addition.damage; target.lossJ += addition.lossJ; target.wobble += addition.wobble;
}
export function applyImpact(s: BladeState, e: ImpactEffect) {
  const lost = Math.min(s.spinEnergyJ, e.lossJ);
  const damage = Math.min(s.integrity, e.damage);
  s.spinEnergyJ = Math.max(0, s.spinEnergyJ - lost);
  s.ledger.contactLossJ += lost;
  s.integrity -= damage;
  s.impactDamage += damage;
  s.wobble = clamp(s.wobble + e.wobble, 0, 1);
  return lost * 0.12;
}
