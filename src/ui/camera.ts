export type CameraView = "auto" | "wide" | "low";
export interface CameraTarget {
  xM: number;
  zM: number;
  active: boolean;
  pose?: { yM: number };
}
/** Framing is constrained by every living top; action zoom never crops a teammate or rival. */
export function cameraPlan(
  blades: readonly CameraTarget[],
  width: number,
  height: number,
  view: CameraView,
  yaw: number,
) {
  const live = blades.filter((b) => b.active),
    points = live.length ? live : blades,
    wide = view === "wide",
    elevation = view === "low" ? 1.55 : wide ? 3.2 : 2.35,
    distance = 3.4,
    sinE = elevation / Math.hypot(elevation, distance),
    cosE = distance / Math.hypot(elevation, distance);
  const center = (key: "xM" | "zM") =>
    wide || !points.length
      ? 0
      : Math.max(
          -0.68,
          Math.min(
            0.68,
            (Math.min(...points.map((b) => b[key])) +
              Math.max(...points.map((b) => b[key]))) /
              2,
          ),
        );
  const x = center("xM"),
    z = center("zM"),
    rightX = Math.cos(yaw),
    rightZ = -Math.sin(yaw);
  let horizontal = wide ? 1.08 : 0.1,
    vertical = wide ? 0.72 : 0.14;
  for (const b of points) {
    const dx = b.xM - x,
      dz = b.zM - z;
    horizontal = Math.max(
      horizontal,
      Math.abs(dx * rightX + dz * rightZ) + 0.08,
    );
    vertical = Math.max(
      vertical,
      Math.abs(
        ((b.pose?.yM ?? 0.02) - 0.02) * cosE -
          (dx * Math.sin(yaw) + dz * Math.cos(yaw)) * sinE,
      ) + 0.08,
    );
  }
  const coverage = Math.min(
      (width * 0.44) / (horizontal + 0.08),
      (height * (wide ? 0.35 : 0.3)) / (vertical + 0.08),
    ),
    base = Math.min((width * 0.44) / 1.08, (height * 0.3) / 0.72),
    zoom = Math.min(coverage, base * (wide ? 1 : view === "low" ? 2.1 : 2.5));
  return { x, z, y: 0.02, height: elevation, distance, yaw, zoom };
}
