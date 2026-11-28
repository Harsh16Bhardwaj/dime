import type { ArenaId } from "./arenas";
import { hazardAvoidance } from "./stadiums";
import type { ControlInput, MatchSnapshot } from "./contracts";
import { createRandom } from "./random";
import { normalizeInput } from "./input";
/** Same steering input API as the player. No direct state mutation or bonus energy. */
export function botInput(
  state: MatchSnapshot,
  id: string,
  seed: number,
  style?: "raider" | "warden" | "wisp",
  arenaId?: ArenaId,
): ControlInput {
  const me = state.blades.find((b) => b.id === id),
    other = state.blades.find(
      (b) =>
        b.id !== id &&
        b.active &&
        (me?.team === undefined || b.team !== me.team),
    );
  if (!me?.active || !other) return normalizeInput(0, 0);
  if (style && me.pose) {
    const dx = other.xM - me.xM,
      dz = other.zM - me.zM,
      distance = Math.hypot(dx, dz),
      radius = Math.hypot(me.xM, me.zM),
      hot = (me.strain ?? 0) > 68;
    const cycle = (state.tick + (id === "player" ? 0 : 75) + (seed % 47)) % 300,
      start = style === "raider" ? 60 : style === "warden" ? 150 : 210,
      length = style === "wisp" ? 40 : 54,
      attack = cycle >= start && cycle < start + length,
      age = cycle - start;
    const avoid = hazardAvoidance(arenaId, me.xM, me.zM, state.tick, seed),
      escaping = Math.hypot(avoid.x, avoid.z) > 0.1;
    const toward = normalizeInput(
        dx + other.vxMps * 0.18,
        dz + other.vzMps * 0.18,
      ),
      magnitude = Math.hypot(toward.x, toward.z),
      direction =
        magnitude > 0.001
          ? { x: toward.x / magnitude, z: toward.z / magnitude }
          : { x: 1, z: 0 };
    let steering = normalizeInput(0, 0);
    if (radius > 0.76)
      steering = normalizeInput(
        -me.xM * 5 - me.vxMps * 0.8 + avoid.x,
        -me.zM * 5 - me.vzMps * 0.8 + avoid.z,
      );
    else if (hot && !escaping) steering = normalizeInput(0, 0);
    else if (style === "wisp" && distance < 0.24 && !attack)
      steering = normalizeInput(-direction.x + avoid.x, -direction.z + avoid.z);
    else if (attack) {
      const previous = Math.hypot(me.inputX, me.inputZ),
        heading =
          age < 3 || previous < 0.2
            ? direction
            : { x: me.inputX / previous, z: me.inputZ / previous };
      steering = normalizeInput(heading.x + avoid.x, heading.z + avoid.z);
    } else if (cycle >= start + length && cycle < start + length + 54)
      steering = normalizeInput(avoid.x, avoid.z);
    else {
      const turn = id === "player" ? 1 : -1,
        space = style === "wisp" ? 0.32 : style === "warden" ? 0.23 : 0.22,
        radial = Math.max(-0.8, Math.min(0.8, (distance - space) * 3.5)),
        x = direction.x * radial - direction.z * turn * 0.65,
        z = direction.z * radial + direction.x * turn * 0.65;
      steering = normalizeInput(
        x -
          me.vxMps * 0.45 -
          me.xM * Math.max(0, (radius - 0.62) * 5) +
          avoid.x,
        z -
          me.vzMps * 0.45 -
          me.zM * Math.max(0, (radius - 0.62) * 5) +
          avoid.z,
      );
    }
    const incoming = other.vxMps * dx + other.vzMps * dz < -0.04;
    const counter = me.powerName === "Counterdrive",
      guardPower = me.powerName === "Brace Lock" || me.powerName === "Lockdown",
      recenter = me.powerName === "Recenter",
      cruise = me.powerName === "Cruise",
      cast = counter
        ? distance < 0.25 && incoming
        : guardPower
          ? distance < 0.27 && incoming
          : recenter
            ? (me.pose?.tilt ?? 0) > 0.2
            : cruise
              ? me.rpm < 6000 || (me.strain ?? 0) > 45
              : attack && distance < 0.28;
    return {
      ...steering,
      brace:
        style === "warden" &&
        !attack &&
        !hot &&
        distance < 0.23 &&
        incoming &&
        !escaping,
      dash:
        style === "raider" &&
        attack &&
        age < 3 &&
        distance > 0.1 &&
        distance < 0.48 &&
        !hot &&
        !escaping,
      discharge: cast && !hot && (me.dischargeReady ?? 0) >= 0.999,
    };
  }

  const random = createRandom(
    (seed + Math.floor(state.tick / 45) * 101 + id.length * 17) >>> 0,
  );
  // Committed movement windows: orbit, coast, intercept, recover. No homing every tick.
  const phase = Math.floor(state.tick / 150) % 4;
  const orbit = Math.atan2(me.zM, me.xM) + (id.length % 2 ? 0.85 : -0.85);
  const radius = 0.32 + random() * 0.22;

  const attack =
    me.pose !== undefined ? phase === 0 || phase === 2 : phase === 2;
  const tx = attack ? other.xM + other.vxMps * 0.18 : Math.cos(orbit) * radius;
  const tz = attack ? other.zM + other.vzMps * 0.18 : Math.sin(orbit) * radius;
  const edge = Math.max(0, (Math.hypot(me.xM, me.zM) - 0.68) * 7);
  const steering =
    phase === 1 && edge === 0
      ? normalizeInput(0, 0)
      : normalizeInput(
          (tx - me.xM) * 2 - me.vxMps * 0.38 - me.xM * edge,
          (tz - me.zM) * 2 - me.vzMps * 0.38 - me.zM * edge,
        );
  const nearby = Math.hypot(me.xM - other.xM, me.zM - other.zM) < 0.18;
  return {
    ...steering,
    discharge:
      (me.dischargeActive || me.dischargeReady >= 0.999) &&
      me.heatC < 80 &&
      me.chargeJ > 0 &&
      (me.dischargeActive || me.rpm < 5600 || nearby),
  };
}
