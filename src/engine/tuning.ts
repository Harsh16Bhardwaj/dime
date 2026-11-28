export const TUNING = Object.freeze({
  version: "0.10.0-reliable-powers",
  fixedDtSeconds: 1 / 60,
  maxCatchupTicks: 5,
  hudHz: 15,
  arenaRadiusM: 0.9,
  rimRadiusM: 0.915,
  rimHalfThicknessM: 0.025,
  pocketAngleRad: 0.18,
  rimSegmentsPerQuadrant: 24,
  nominalBladeDiameterM: 0.065,
  ambientC: 25,
  hardRpm: 15000,
  launchEnergyJ: 10,
  spinAllocation: 0.85,
  launchSpeedMps: 1.05,
  bowlAccelerationPerM: 1.15,
  translationDrag: 0.65,
  driveMaxForceN: 0.085,
  driveEfficiency: 0.72,
  steeringLossW: 0.004,
  linearSpinDrag: 2e-7,
  maxDriveSpeedMps: 1.8,
  spinOutRpm: 350,
  spinOutDelaySeconds: 0.45,
  minimumImpactSpeedMps: 0.08,
  impactRepeatSeconds: 0.1,
  defaultDurationSeconds: 90,
});
export function rpmFromEnergy(energyJ: number, inertiaKgM2: number): number {
  if (
    !Number.isFinite(energyJ) ||
    energyJ < 0 ||
    !Number.isFinite(inertiaKgM2) ||
    inertiaKgM2 <= 0
  )
    throw new Error("Invalid rotational state");
  return (Math.sqrt((2 * energyJ) / inertiaKgM2) * 60) / (2 * Math.PI);
}
export function bowlHeight(r: number): number {
  return 0.075 * (r / TUNING.arenaRadiusM) ** 2;
}
export function rimSegments() {
  const segments: {
    x: number;
    z: number;
    angle: number;
    halfLength: number;
  }[] = [];
  const step =
    (Math.PI / 2 - TUNING.pocketAngleRad) / TUNING.rimSegmentsPerQuadrant;
  for (let q = 0; q < 4; q++)
    for (let i = 0; i < TUNING.rimSegmentsPerQuadrant; i++) {
      const a = (q * Math.PI) / 2 + (i + 0.5) * step;
      segments.push({
        x: Math.cos(a) * TUNING.rimRadiusM,
        z: -Math.sin(a) * TUNING.rimRadiusM,
        angle: -a - Math.PI / 2,
        halfLength: Math.sin(step / 2) * TUNING.rimRadiusM + 0.001,
      });
    }
  return segments;
}
