import type { ControlInput } from "./contracts";
export const ZERO_INPUT: ControlInput = Object.freeze({
  x: 0,
  z: 0,
  discharge: false,
});
export function normalizeInput(
  x: number,
  z: number,
  deadZone = 0,
): ControlInput {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return { ...ZERO_INPUT };
  const length = Math.hypot(x, z);
  if (length <= deadZone) return { ...ZERO_INPUT };
  const magnitude = Math.min(1, (length - deadZone) / (1 - deadZone));
  return {
    x: (x / length) * magnitude,
    z: (z / length) * magnitude,
    discharge: false,
  };
}
export function keyboardInput(keys: ReadonlySet<string>): ControlInput {
  return normalizeInput(
    Number(keys.has("KeyD") || keys.has("ArrowRight")) -
      Number(keys.has("KeyA") || keys.has("ArrowLeft")),
    Number(keys.has("KeyS") || keys.has("ArrowDown")) -
      Number(keys.has("KeyW") || keys.has("ArrowUp")),
  );
}
let activeYaw = Math.atan2(1.1, 3.2);
export function setCameraYaw(yaw: number) {
  if (Number.isFinite(yaw)) activeYaw = yaw;
}
export function cameraRelative(input: ControlInput): ControlInput {
  const rightX = Math.cos(activeYaw),
    rightZ = -Math.sin(activeYaw);
  return {
    ...input,
    x: input.x * rightX - input.z * rightZ,
    z: input.x * rightZ + input.z * rightX,
  };
}
