import { powerStatus } from "./powers";
import {
  createDisc,
  armDisc,
  discModifiers,
  discProc,
  discAbility,
} from "../domain/discs";
import {
  stadiumFloor,
  wallSegments,
  inBounds,
  GRINDERS,
  BUMPERS,
  bombAt,
  BOMB_RADIUS,
  rodPose,
} from "./stadiums";
import { createTactic, stepTactic, TACTICS } from "./tactics";
import { surfaceVelocity, honeyPads, ARENAS } from "./arenas";
import { handlingHeat, impactHeat } from "./handlingHeat";
import R from "@dimforge/rapier3d-compat";
import { Quaternion, Vector3 } from "three";
import { PARTS, SLOTS } from "../domain/catalogue";
import { deriveBuild, coefficients } from "../domain/build";
import { componentShape, assemblyShapes } from "../domain/families";
import { bowlHeight, TUNING, rimSegments } from "./tuning";
import { createRandom } from "./random";
import { normalizeInput, ZERO_INPUT } from "./input";
import {
  createPower,
  powerStep,
  counterContact,
  protection,
  addHeat,
} from "./powers";
import type {
  BladeState,
  MatchConfig,
  MatchEngine,
  GameEvent,
  MatchResult,
} from "./contracts";

let init: Promise<void> | undefined,
  ready = false,
  live = 0;
export function initPhysics3D() {
  return (init ??= R.init().then(() => {
    ready = true;
  }));
}
export const physics3DDiagnostics = () => ({ active: live });
// Phase-averaged rotational envelopes: full angular momentum and surface velocity,
// with axial phase integrated separately from the native solver's capped rotation.
export const SUBSTEPS = 4,
  H = 1 / (60 * SUBSTEPS);
const vec = (v: { x: number; y: number; z: number }) =>
  new Vector3(v.x, v.y, v.z);
const quat = (q: { x: number; y: number; z: number; w: number }) =>
  new Quaternion(q.x, q.y, q.z, q.w);
const UP = new Vector3(0, 1, 0);
function envelope(radius: number, height: number) {
  const v: number[] = [];
  for (const y of [-height / 2, height / 2])
    for (let n = 0; n < 24; n++) {
      const a = (n * Math.PI) / 12;
      v.push(Math.cos(a) * radius, y, Math.sin(a) * radius);
    }
  return R.ColliderDesc.convexHull(new Float32Array(v))!;
}
export function inertiaMultiply(
  w: Vector3,
  q: Quaternion,
  inertia: Vector3,
  inverse = false,
) {
  const local = w.clone().applyQuaternion(q.clone().invert());
  if (inverse) local.divide(inertia);
  else local.multiply(inertia);
  return local.applyQuaternion(q);
}
/** Shared axisymmetric tier mass model, with the parallel-axis theorem. */
export function assemblyMass(build: MatchConfig["builds"][number]) {
  const shapes = assemblyShapes(build),
    layers = SLOTS.map((slot) => {
      const p = PARTS[build[slot].definitionId],
        g = shapes[slot];
      return { slot, p, g };
    });
  const mass = layers.reduce((n, l) => n + l.p.massKg, 0),
    com = layers.reduce((n, l) => n + l.p.massKg * l.g.y, 0) / mass;
  const axial = layers.reduce(
    (n, l) =>
      n + l.p.massKg * l.g.radius ** 2 * (l.slot === "disc" ? 0.78 : 0.5),
    0,
  );
  const transverse = layers.reduce(
    (n, l) =>
      n +
      l.p.massKg *
        (l.g.radius ** 2 * (l.slot === "disc" ? 0.39 : 0.25) +
          l.g.height ** 2 / 12 +
          (l.g.y - com) ** 2),
    0,
  );
  return {
    layers,
    mass,
    com,
    inertia: new Vector3(transverse, axial, transverse),
  };
}
export function createMatch3D(source: MatchConfig): MatchEngine {
  if (source.arenaId && !ARENAS.some((a) => a.id === source.arenaId))
    throw Error("Unknown arena");
  if (!ready) throw Error("Await 3D physics initialization");
  if (
    source.engineVersion !== "3d-1" ||
    source.builds.length < 2 ||
    source.builds.length > 4
  )
    throw Error("Invalid 3D match");
  const config = structuredClone(source),
    random = createRandom(config.seed),
    derived = config.builds.map(deriveBuild),
    mass = config.builds.map(assemblyMass);
  if (
    config.teams &&
    (config.teams.length !== config.builds.length ||
      config.teams.some((n) => n !== 0 && n !== 1) ||
      new Set(config.teams).size !== 2)
  )
    throw Error("Invalid teams");
  const duration = config.durationSeconds ?? 90;
  if (!Number.isFinite(duration) || duration <= 0 || duration > 90)
    throw Error("Invalid duration");
  if (
    !Number.isInteger(config.seed) ||
    config.seed < 0 ||
    config.seed > 0xffffffff
  )
    throw Error("Invalid seed");
  config.launches?.forEach((l) => {
    if (
      !Number.isFinite(l.aimRad) ||
      !Number.isFinite(l.power) ||
      l.power < 0.25 ||
      l.power > 1
    )
      throw Error("Invalid launch");
  });
  config.initial?.forEach((s) => {
    if (
      !Object.values(s).every(Number.isFinite) ||
      Math.abs(s.xM ?? 0) > 1.1 ||
      Math.abs(s.zM ?? 0) > 1.1 ||
      Math.abs(s.vxMps ?? 0) > 15 ||
      Math.abs(s.vzMps ?? 0) > 15 ||
      (s.spinEnergyJ ?? 0) < 0 ||
      (s.chargeJ ?? 0) < 0
    )
      throw Error("Invalid initial state");
  });
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  live++;
  world.timestep = H;
  world.lengthUnit = 0.05;
  world.integrationParameters.numSolverIterations = 4;
  world.integrationParameters.maxCcdSubsteps = 2;
  // One continuous triangle bowl; no flat-floor gravity approximation.
  const verts: number[] = [],
    indices: number[] = [],
    rings = 8,
    sectors = 32;
  for (let j = 0; j <= rings; j++)
    for (let i = 0; i < sectors; i++) {
      const r = (0.95 * j) / rings,
        a = (i * 2 * Math.PI) / sectors;
      verts.push(r * Math.cos(a), bowlHeight(r), r * Math.sin(a));
    }
  for (let j = 0; j < rings; j++)
    for (let i = 0; i < sectors; i++) {
      const a = j * sectors + i,
        b = j * sectors + ((i + 1) % sectors),
        c = a + sectors,
        d = b + sectors;
      indices.push(a, b, c, b, d, c);
    }
  const polygon = stadiumFloor(config.arenaId);
  const floor = world.createCollider(
    R.ColliderDesc.trimesh(
      polygon?.vertices ?? new Float32Array(verts),
      polygon?.indices ?? new Uint32Array(indices),
    )
      .setFriction(0)
      .setRestitution(0.12),
  );
  for (const s of polygon
    ? wallSegments(config.arenaId).map((s) => ({
        ...s,
        halfLength: s.half / 4,
      }))
    : rimSegments().filter((_, i) => i % 4 === 1))
    world.createCollider(
      R.ColliderDesc.cuboid(s.halfLength * 4, 0.025, TUNING.rimHalfThicknessM)
        .setTranslation(
          s.x,
          polygon ? bowlHeight(Math.hypot(s.x, s.z)) + 0.027 : 0.09,
          s.z,
        )
        .setRotation({
          x: 0,
          y: Math.sin(-s.angle / 2),
          z: 0,
          w: Math.cos(-s.angle / 2),
        })
        .setRestitution(0.48)
        .setFriction(0),
    );
  const floorHandles = new Set([floor.handle]);
  if (config.arenaId === "honeycomb")
    for (const p of honeyPads())
      floorHandles.add(
        world.createCollider(
          envelope(0.065, 0.006)
            .setTranslation(p.x, bowlHeight(0.39) + 0.001, p.z)
            .setFriction(0)
            .setRestitution(0.22),
        ).handle,
      );
  if (config.arenaId === "crucible")
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      floorHandles.add(
        world.createCollider(
          R.ColliderDesc.cuboid(0.09, 0.008, 0.04)
            .setTranslation(
              Math.cos(a) * 0.55,
              bowlHeight(0.55) + 0.006,
              Math.sin(a) * 0.55,
            )
            .setRotation({
              x: 0,
              y: Math.sin(-a / 2),
              z: 0,
              w: Math.cos(-a / 2),
            })
            .setFriction(0)
            .setRestitution(0.3),
        ).handle,
      );
    }
  const hazardColliders = new Map<number, string>(),
    hazardContacts = new Map<number, number>();
  const movers: {
    body: R.RigidBody;
    index: number;
    kind: "grinder" | "rod";
  }[] = [];
  if (config.arenaId === "foundry")
    GRINDERS.forEach((p, index) => {
      const body = world.createRigidBody(
        R.RigidBodyDesc.kinematicPositionBased().setTranslation(
          p.x,
          bowlHeight(Math.hypot(p.x, p.z)) + 0.022,
          p.z,
        ),
      );
      const hub = world.createCollider(
        R.ColliderDesc.cylinder(0.022, 0.075).setFriction(0),
        body,
      );
      hazardColliders.set(hub.handle, "GRINDER");
      for (let n = 0; n < 2; n++) {
        const c = world.createCollider(
          R.ColliderDesc.cuboid(0.115, 0.018, 0.02)
            .setRotation({
              x: 0,
              y: Math.sin((n * Math.PI) / 4),
              z: 0,
              w: Math.cos((n * Math.PI) / 4),
            })
            .setFriction(0)
            .setRestitution(0.5),
          body,
        );
        hazardColliders.set(c.handle, "GRINDER");
      }
      movers.push({ body, index, kind: "grinder" });
    });
  if (config.arenaId === "foosball")
    for (let index = 0; index < 3; index++) {
      const pose = rodPose(index, 0),
        body = world.createRigidBody(
          R.RigidBodyDesc.kinematicPositionBased()
            .setTranslation(pose.x, 0.09, 0)
            .setRotation({
              x: 0,
              y: 0,
              z: Math.sin(pose.angle / 2),
              w: Math.cos(pose.angle / 2),
            }),
        );
      for (const z of [-0.34, 0, 0.34]) {
        const c = world.createCollider(
          R.ColliderDesc.cuboid(0.025, 0.034, 0.045)
            .setTranslation(0, -0.038, z)
            .setFriction(0)
            .setRestitution(0.7),
          body,
        );
        hazardColliders.set(c.handle, "SWEEPER");
      }
      movers.push({ body, index, kind: "rod" });
    }
  if (config.arenaId === "crossfire")
    for (const p of BUMPERS) {
      const c = world.createCollider(
        R.ColliderDesc.cylinder(0.025, 0.065)
          .setTranslation(p.x, bowlHeight(Math.hypot(p.x, p.z)) + 0.025, p.z)
          .setFriction(0)
          .setRestitution(1),
      );
      hazardColliders.set(c.handle, "BUMPER");
    }
  let lastBomb = -1;
  const tags = new Map<number, { index: number; slot: string }>();
  const tactics = config.builds.map(createTactic),
    discs = config.builds.map(createDisc);
  const tipTraumaUntil = config.builds.map(() => 0);
  const powers = config.builds.map(createPower),
    grounded = config.builds.map(() => true),
    lastGrip = config.builds.map(() => -Infinity),
    lastHits = new Map<string, number>();
  const bodies = mass.map((m, i) => {
    const a = (i * 2 * Math.PI) / mass.length,
      initial = config.initial?.[i],
      launch = config.launches?.[i] ?? { power: 0.9, aimRad: a };
    const x = initial?.xM ?? -Math.cos(a) * 0.3,
      z = initial?.zM ?? -Math.sin(a) * 0.3;
    const tilt = initial?.tiltRad ?? 0.06 + (random() - 0.5) * 0.035,
      q = new Quaternion().setFromAxisAngle(
        new Vector3(Math.sin(a), 0, Math.cos(a)),
        tilt,
      );
    const energy = initial?.spinEnergyJ ?? 6.8 * launch.power ** 2,
      omega = Math.min(
        (15000 * Math.PI) / 30,
        Math.sqrt((2 * energy) / m.inertia.y),
      ),
      axis = UP.clone().applyQuaternion(q);
    const body = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(
          x,
          initial?.yM ?? bowlHeight(Math.hypot(x, z)) + 0.002,
          z,
        )
        .setRotation(q)
        .setAdditionalMassProperties(
          m.mass,
          { x: 0, y: m.com, z: 0 },
          m.inertia,
          { x: 0, y: 0, z: 0, w: 1 },
        )
        .setLinvel(
          initial?.vxMps ?? Math.cos(launch.aimRad) * 0.65,
          0,
          initial?.vzMps ?? Math.sin(launch.aimRad) * 0.65,
        )
        .setAngvel(axis.multiplyScalar(omega))
        .setCanSleep(false),
    );
    const colliders = m.layers.map((l) => {
      const { g, slot } = l;
      // Swept rotational envelope: tier/tilt contact is real; exact tooth phase is not simulated.
      const h = slot === "tip" ? g.height * 0.35 : g.height;
      const y = slot === "tip" ? g.y + g.height * 0.25 : g.y;
      const c = world.createCollider(
        envelope(g.radius, h)
          .setTranslation(0, y, 0)
          .setMass(0)
          .setFriction(0)
          .setRestitution(slot === "tip" ? 0.08 : 0.42),
        body,
      );
      tags.set(c.handle, { index: i, slot });
      return c;
    });
    const tip = componentShape(config.builds[i].tip.definitionId, "tip");
    const contact = world.createCollider(
      R.ColliderDesc.ball(Math.min(0.0015, tip.radius * 0.35))
        .setTranslation(0, Math.min(0.0015, tip.radius * 0.35), 0)
        .setMass(0)
        .setFriction(0)
        .setRestitution(0.06),
      body,
    );
    tags.set(contact.handle, { index: i, slot: "tip" });
    colliders.push(contact);
    return { body, colliders };
  });
  const groundPoints = bodies.map(({ body }) => vec(body.translation()));
  const momenta = bodies.map(({ body }, i) =>
    inertiaMultiply(vec(body.angvel()), quat(body.rotation()), mass[i].inertia),
  );
  const physicalOmega = (i: number) =>
    inertiaMultiply(
      momenta[i],
      quat(bodies[i].body.rotation()),
      mass[i].inertia,
      true,
    );
  const states: BladeState[] = bodies.map(({ body }, i) => {
    const p = body.translation(),
      v = body.linvel(),
      m = mass[i],
      w = vec(body.angvel()),
      c = coefficients(derived[i].ratings),
      energy = 0.5 * m.inertia.y * w.lengthSq();
    const initial = config.initial?.[i];
    if (initial?.powerReadyAt !== undefined)
      powers[i].readyAt = Math.max(0, initial.powerReadyAt);
    if (initial?.chargeJ !== undefined)
      powers[i].reserve = Math.min(initial.chargeJ, powers[i].family.coreJ);
    if (initial?.heatC !== undefined)
      powers[i].strain = Math.max(0, (initial.heatC - 25) / 0.85);
    return {
      team: config.teams?.[i],
      id: i === 0 ? "player" : i === 1 ? "rival" : `blade-${i + 1}`,
      xM: p.x,
      zM: p.z,
      vxMps: v.x,
      vzMps: v.z,
      angleRad: 0,
      spinEnergyJ: energy,
      rpm: (w.length() * 30) / Math.PI,
      integrity: initial?.integrity ?? c.maxIntegrity,
      maxIntegrity: c.maxIntegrity,
      safeRpm: c.safeRpm,
      heatC: 25,
      chargeJ: powers[i].reserve,
      wobble: 0,
      stressDamage: 0,
      impactDamage: 0,
      dischargeActive: false,
      dischargeReady: 0,
      dischargeHeld: false,
      dischargeRest: 0,
      thermalLatched: false,
      limiter: "",
      active: true,
      spinOutSeconds: 0,
      eliminatedBy: null,
      forceX: 0,
      forceZ: 0,
      inputX: 0,
      inputZ: 0,
      contacts: 0,
      lastImpulseNs: 0,
      initialSpinEnergyJ: energy,
      maxRpm: (w.length() * 30) / Math.PI,
      tactic: "ready",
      dashReady: 1,
      rivalStyle: i === 1 ? config.rivalStyle : undefined,
      pose: { yM: p.y, q: { ...body.rotation() }, tilt: 0, grounded: true },
      strain: 0,
      powerName: powers[i].family.power.name,
      powerPhase: "idle",
      discAbility: discAbility(config.builds[i]).name,
      discActive: false,
      ledger: {
        initialJ: energy,
        passiveLossJ: 0,
        driveLossJ: 0,
        contactLossJ: 0,
        transferredJ: 0,
        consumedChargeJ: 0,
        couplingLossJ: 0,
        remainingJ: energy,
      },
    };
  });
  let tick = 0,
    result: MatchResult | null = null,
    disposed = false,
    serial = 0;
  const events: GameEvent[] = [];
  const emit = (e: Omit<GameEvent, "id" | "tick">) =>
    events.push({ ...e, id: `${config.seed}:3d:${++serial}`, tick });
  function axial(i: number, change: number) {
    const b = bodies[i].body,
      q = quat(b.rotation()),
      axis = UP.clone().applyQuaternion(q),
      w = physicalOmega(i),
      old = w.dot(axis),
      energy = 0.5 * mass[i].inertia.y * old * old;
    const target = Math.min(
        0.5 * mass[i].inertia.y * ((15000 * Math.PI) / 30) ** 2,
        Math.max(0, energy + change),
      ),
      next = Math.sqrt((2 * target) / mass[i].inertia.y) * (old < 0 ? -1 : 1);
    momenta[i].addScaledVector(axis, mass[i].inertia.y * (next - old));
    return target - energy;
  }
  function mechanical(i: number) {
    const b = bodies[i].body,
      w = physicalOmega(i),
      q = quat(b.rotation());
    return (
      0.5 * mass[i].mass * vec(b.linvel()).lengthSq() +
      0.5 * w.dot(inertiaMultiply(w, q, mass[i].inertia)) +
      mass[i].mass * 9.81 * b.worldCom().y
    );
  }
  return {
    config,
    step(dt, inputs) {
      if (disposed) throw Error("Disposed match");
      if (Math.abs(dt - 1 / 60) > 1e-12)
        throw Error("Fixed 60 Hz input required");
      if (result) return;
      tick++;
      const t = tick / 60,
        before = states.map((s, i) => ({
          energy: mechanical(i),
          x: s.xM,
          z: s.zM,
          vx: s.vxMps,
          vz: s.vzMps,
        }));
      for (let i = 0; i < states.length; i++) {
        const s = states[i],
          b = bodies[i].body,
          p = powers[i],
          d = derived[i],
          c = coefficients(d.ratings),
          raw = inputs[s.id] ?? ZERO_INPUT,
          input = normalizeInput(raw.x, raw.z);
        if (!s.active) continue;
        const tactic = tactics[i],
          action = stepTactic(
            tactic,
            t,
            raw,
            grounded[i],
            p.strain,
            s.spinEnergyJ,
          );
        if (action.started) {
          const spent = -axial(i, -TACTICS.spinCostJ);
          s.ledger.driveLossJ += spent;
          addHeat(p, TACTICS.heat);
          s.heatCause = "DASH";
          s.heatCauseUntil = t + 1;
        }
        const previousX = s.inputX,
          previousZ = s.inputZ;
        s.inputX = input.x;
        s.inputZ = input.z;
        b.resetForces(false);
        b.resetTorques(false);
        if (grounded[i]) lastGrip[i] = t;
        const powerGrip =
          grounded[i] || (t - lastGrip[i] < 0.12 && s.wobble < 0.4);
        const power = powerStep(
          p,
          t,
          dt,
          !!raw.discharge &&
            tactic.phase !== "dash" &&
            tactic.phase !== "recovery",
          powerGrip,
        );
        if (power.started) {
          armDisc(discs[i]);
          emit({
            type: "discharge-started",
            participantId: s.id,
            reason: p.family.power.name,
          });
        }
        p.strain = Math.max(
          0,
          p.strain -
            discModifiers(discs[i], p.phase === "active" && grounded[i])
              .cooling *
              dt,
        );
        const split = p.family.power.workSplit,
          axialAllowance = power.work * (split?.axial ?? 0),
          added = axial(i, axialAllowance);
        s.ledger.transferredJ += added;

        const w = Math.abs(
          physicalOmega(i).dot(UP.clone().applyQuaternion(quat(b.rotation()))),
        );
        // Bearing + air drag + finite contact-patch torsion. Every removal is energy bounded.
        const tip = componentShape(config.builds[i].tip.definitionId, "tip"),
          patch = tip.radius * 0.1;
        const loss =
          0.4 *
          Math.max(
            0,
            (c.bearingTorqueNm * 0.35 +
              c.quadraticDrag * w * w +
              (grounded[i] ? mass[i].mass * 9.81 * patch * 0.025 : 0)) *
              w *
              dt *
              (1 + p.strain / 150),
          );
        s.ledger.passiveLossJ += -axial(i, -loss);
        addHeat(p, loss * 10);
        if (Math.hypot(input.x, input.z) < 0.1 && tactic.phase !== "dash")
          p.strain = Math.max(0, p.strain - 4 * dt);
        const movementHeat = handlingHeat(
          s.vxMps,
          s.vzMps,
          input.x,
          input.z,
          previousX,
          previousZ,
          dt,
          grounded[i],
        );
        addHeat(p, movementHeat);
        if (movementHeat > 0.15) {
          s.heatCause = "HARD TURN";
          s.heatCauseUntil = t + 1;
        } else if (movementHeat > 0.025 && (s.heatCauseUntil ?? 0) < t) {
          s.heatCause = "DRIVING";
          s.heatCauseUntil = t + 0.3;
        }
        if (power.started) {
          s.heatCause = "CORE ACTIVE";
          s.heatCauseUntil = t + 1.5;
        }
        const v = vec(b.linvel()),
          speed = Math.hypot(v.x, v.z),
          commit = p.phase === "active" ? 1 - p.family.power.commitPenalty : 1,
          thermal = p.latched ? 0.35 : 1;
        const driveMax =
            0.095 * c.gripFactor * commit * thermal * Math.min(1, s.rpm / 2500),
          speedFactor =
            input.x * v.x + input.z * v.z > 0
              ? Math.max(0, 1 - (speed / 1.8) ** 4)
              : 1;
        const movement =
          tactic.phase === "brace"
            ? TACTICS.braceMovement
            : tactic.phase === "recovery"
              ? 0.45
              : 1;
        let fx = grounded[i] ? input.x * driveMax * speedFactor * movement : 0,
          fz = grounded[i] ? input.z * driveMax * speedFactor * movement : 0;
        if (tactic.phase === "dash" && grounded[i]) {
          fx = tactic.heading.x * TACTICS.forceN * speedFactor;
          fz = tactic.heading.z * TACTICS.forceN * speedFactor;
        }
        const driveAllowance = power.work * (split?.groundDrive ?? 0);
        if (grounded[i] && driveAllowance > 0) {
          const direction = new Vector3(input.x || v.x, 0, input.z || v.z);
          if (direction.lengthSq() < 0.001)
            direction.set(Math.cos(s.angleRad), 0, Math.sin(s.angleRad));
          direction.normalize();
          const f = Math.min(0.45, driveAllowance / dt / Math.max(0.4, speed));
          fx += direction.x * f * speedFactor;
          fz += direction.z * f * speedFactor;
        }
        // Drive follows the current tip contact, never a previous manifold's world point.
        // A stale contact can become a long lever and incorrectly consume most of the spin reserve.
        const driverRadius = Math.min(
            0.0015,
            componentShape(config.builds[i].tip.definitionId, "tip").radius *
              0.35,
          ),
          driverAxis = UP.clone().applyQuaternion(quat(b.rotation()));
        groundPoints[i]
          .copy(vec(b.translation()))
          .addScaledVector(driverAxis, driverRadius);
        groundPoints[i].y -= driverRadius;
        const fy = (0.15 / (0.9 * 0.9)) * (s.xM * fx + s.zM * fz),
          driveForce = new Vector3(fx, fy, fz),
          arm = groundPoints[i].clone().sub(vec(b.worldCom())),
          torque = arm.clone().cross(driveForce);
        const positiveWork =
            Math.max(0, driveForce.dot(v) * dt) +
            0.5 *
              dt *
              dt *
              (driveForce.lengthSq() / mass[i].mass +
                torque.dot(
                  inertiaMultiply(
                    torque,
                    quat(b.rotation()),
                    mass[i].inertia,
                    true,
                  ),
                )),
          cost =
            Math.max(0, positiveWork - driveAllowance) / 0.72 +
            0.001 * Math.hypot(input.x, input.z) * dt;
        const paid = -axial(i, -cost),
          ratio = cost > 0 ? Math.min(1, paid / cost) : 1;
        fx *= ratio;
        fz *= ratio;
        s.ledger.driveLossJ += paid;
        addHeat(p, paid * 4);
        if (grounded[i]) {
          const axis = UP.clone().applyQuaternion(quat(b.rotation())),
            omega = physicalOmega(i),
            damping = omega
              .clone()
              .addScaledVector(axis, -omega.dot(axis))
              .multiplyScalar(-(0.3 + d.ratings.stability / 100) * 0.000001);
          damping.clampLength(0, mass[i].mass * 9.81 * 0.00006);
          b.addTorque(damping, true);
        }
        if (grounded[i]) {
          const target = surfaceVelocity(config.arenaId, s.xM, s.zM);
          if (target.x || target.z) {
            const traction = new Vector3(
              target.x - v.x,
              0,
              target.z - v.z,
            ).multiplyScalar(mass[i].mass * 2);
            traction.clampLength(0, 0.035);
            b.addForce(traction, true);
          }
        }
        s.forceX = fx;
        s.forceZ = fz;
        b.addForceAtPoint(
          { x: fx, y: fy * ratio, z: fz },
          groundPoints[i],
          true,
        );
        b.addForce(
          {
            x: -v.x * mass[i].mass * 0.16,
            y: 0,
            z: -v.z * mass[i].mass * 0.16,
          },
          true,
        );
        // Grounded actuator applies a finite tilt torque; there is no forced upright pose.
        const tiltAllowance = power.work * (split?.groundTilt ?? 0);
        let tiltWork = 0;
        if (grounded[i] && tiltAllowance > 0) {
          const axis = UP.clone().applyQuaternion(quat(b.rotation())),
            torque = axis.clone().cross(UP).multiplyScalar(0.0025);
          torque.clampLength(0, 0.0007);
          const upper =
            (Math.abs(torque.dot(physicalOmega(i))) +
              (torque.lengthSq() * dt) /
                (2 * Math.min(mass[i].inertia.x, mass[i].inertia.y))) *
            dt;
          torque.multiplyScalar(
            upper > tiltAllowance ? tiltAllowance / upper : 1,
          );
          tiltWork = Math.min(upper, tiltAllowance);
          b.addTorque(torque, true);
        }
        const unused = Math.max(
          0,
          power.work -
            added -
            Math.min(driveAllowance, positiveWork) -
            tiltWork,
        );
        p.work -= unused;
        p.heat += unused;
        s.chargeJ = Math.max(0, p.reserve);
        s.ledger.consumedChargeJ = p.spent + p.committed;
        s.ledger.couplingLossJ = p.heat;
      }
      const spinCeiling = states.map((_, i) =>
        Math.abs(
          physicalOmega(i).dot(
            UP.clone().applyQuaternion(quat(bodies[i].body.rotation())),
          ),
        ),
      );
      const hit = new Map<
        string,
        {
          a: number;
          b: number;
          sa: string;
          sb: string;
          impulse: number;
          point: { x: number; y: number; z: number };
          normal: { x: number; y: number; z: number };
          closing: number;
        }
      >();
      hazardContacts.clear();
      const groundNext = states.map(() => false),
        scraping = states.map(() => false),
        contactLoss = states.map(() => 0);
      for (let sub = 0; sub < SUBSTEPS; sub++) {
        const poses = bodies.map(({ body }, i) => {
          const q = quat(body.rotation()),
            axis = UP.clone().applyQuaternion(q),
            w = physicalOmega(i),
            transverse = w.clone().addScaledVector(axis, -w.dot(axis));
          body.setAngvel(transverse, false);
          return { q, axis, transverse };
        });
        const time = (tick - 1) / 60 + (sub + 1) * H;
        for (const m of movers) {
          if (m.kind === "grinder") {
            const a = time * 2.2 * (m.index ? 1 : -1);
            m.body.setNextKinematicRotation({
              x: 0,
              y: Math.sin(a / 2),
              z: 0,
              w: Math.cos(a / 2),
            });
          } else {
            const pose = rodPose(m.index, time);
            m.body.setNextKinematicTranslation({ x: pose.x, y: 0.09, z: 0 });
            m.body.setNextKinematicRotation({
              x: 0,
              y: 0,
              z: Math.sin(pose.angle / 2),
              w: Math.cos(pose.angle / 2),
            });
          }
        }
        world.step();
        bodies.forEach(({ body }, i) => {
          if (states[i].active)
            momenta[i].add(
              inertiaMultiply(
                vec(body.angvel()).sub(poses[i].transverse),
                poses[i].q,
                mass[i].inertia,
              ),
            );
        });
        // Sample manifolds after each physical substep, so short driver contacts are retained.
        bodies.forEach(({ colliders }, i) => {
          if (!states[i].active) return;
          for (const ca of colliders)
            world.contactPairsWith(ca, (cb) => {
              const ta = tags.get(ca.handle)!,
                tb = tags.get(cb.handle);
              if (tb && tb.index <= i) return;
              world.contactPair(ca, cb, (manifold, flipped) => {
                let impulse = 0;
                for (let k = 0; k < manifold.numContacts(); k++)
                  impulse += manifold.contactImpulse(k);
                if (floorHandles.has(cb.handle) && ta.slot === "tip") {
                  for (let k = 0; k < manifold.numContacts(); k++)
                    if (manifold.contactDist(k) < 0.0004) groundNext[i] = true;
                }
                if (manifold.numSolverContacts() === 0) return;
                const point = manifold.solverContactPoint(0),
                  normal = manifold.normal();
                if (!point) return;
                if (floorHandles.has(cb.handle) && ta.slot === "tip")
                  groundPoints[i].copy(vec(point));
                const n = vec(normal).multiplyScalar(flipped ? -1 : 1),
                  ra = vec(point).sub(vec(bodies[i].body.worldCom()));
                const wa = physicalOmega(i),
                  va = vec(bodies[i].body.linvel()).add(wa.clone().cross(ra));
                const rb = tb
                  ? vec(point).sub(vec(bodies[tb.index].body.worldCom()))
                  : new Vector3();
                const vb = tb
                  ? vec(bodies[tb.index].body.linvel()).add(
                      physicalOmega(tb.index).cross(rb),
                    )
                  : new Vector3();
                const relative = va.sub(vb),
                  normalSpeed = relative.dot(n),
                  tangent = relative.clone().addScaledVector(n, -normalSpeed),
                  speed = tangent.length();
                if (speed > 1e-6 && impulse > 0) {
                  tangent.divideScalar(speed);
                  let denominator =
                    1 / mass[i].mass +
                    tangent.dot(
                      inertiaMultiply(
                        ra.clone().cross(tangent),
                        poses[i].q,
                        mass[i].inertia,
                        true,
                      ).cross(ra),
                    );
                  if (tb)
                    denominator +=
                      1 / mass[tb.index].mass +
                      tangent.dot(
                        inertiaMultiply(
                          rb.clone().cross(tangent),
                          poses[tb.index].q,
                          mass[tb.index].inertia,
                          true,
                        ).cross(rb),
                      );
                  const gripIndex =
                    ta.slot === "tip" ? i : tb?.slot === "tip" ? tb.index : -1;
                  const mu =
                      gripIndex < 0
                        ? 0.18
                        : Math.min(
                            1.02,
                            0.22 +
                              derived[gripIndex].ratings.grip * 0.006 +
                              (powers[gripIndex].family.id === "viper" &&
                              powers[gripIndex].phase === "active"
                                ? 0.15
                                : 0),
                          ),
                    j =
                      Math.min(speed / Math.max(1, denominator), mu * impulse) *
                      (tb ? 0.12 : 0.015),
                    J = tangent.multiplyScalar(-j);
                  bodies[i].body.applyImpulse(J, true);
                  momenta[i].add(ra.cross(J));
                  if (tb) {
                    bodies[tb.index].body.applyImpulse(
                      J.clone().negate(),
                      true,
                    );
                    momenta[tb.index].add(rb.cross(J).negate());
                  }
                }
                if (floorHandles.has(cb.handle)) {
                  if (ta.slot !== "tip") {
                    scraping[i] = true;
                    contactLoss[i] += impulse * 0.04;
                    states[i].lastContactSlot = ta.slot + " scrape";
                  }
                  return;
                }
                if (hazardColliders.has(cb.handle) && impulse > 0.0001)
                  hazardContacts.set(i, cb.handle);
                if (!tb || impulse < 0.00001) return;
                const key = `${i}:${tb.index}:${ta.slot}:${tb.slot}`,
                  prev = hit.get(key);
                const closing = Math.max(0, normalSpeed);
                hit.set(key, {
                  a: i,
                  b: tb.index,
                  sa: ta.slot,
                  sb: tb.slot,
                  impulse: (prev?.impulse ?? 0) + impulse,
                  point: { ...point },
                  normal: { x: n.x, y: n.y, z: n.z },
                  closing: Math.max(prev?.closing ?? 0, closing),
                });
              });
            });
        });
        bodies.forEach(({ body }, i) => {
          if (!states[i].active) return;
          const L = momenta[i],
            axis = poses[i].axis;
          if (L.lengthSq() > 1e-14)
            axis.applyAxisAngle(
              L.clone().normalize(),
              (L.length() / mass[i].inertia.x) * H,
            );
          const q = new Quaternion().setFromUnitVectors(UP, axis.normalize());
          body.setRotation(q, false);
          const w = physicalOmega(i);
          states[i].angleRad =
            (states[i].angleRad + w.dot(axis) * H) % (Math.PI * 2);
          body.setAngvel(w.addScaledVector(axis, -w.dot(axis)), false);
        });
      }
      for (const [i, handle] of hazardContacts) {
        const key = "hazard:" + i;
        if (t - (lastHits.get(key) ?? -99) < 0.7) continue;
        lastHits.set(key, t);
        const kind = hazardColliders.get(handle)!;
        const damage = kind === "GRINDER" ? 9 : kind === "SWEEPER" ? 5 : 3;
        states[i].integrity = Math.max(0, states[i].integrity - damage);
        states[i].impactDamage += damage;
        spinCeiling[i] *= kind === "GRINDER" ? 0.94 : 0.98;
        addHeat(powers[i], kind === "GRINDER" ? 9 : 4);
        states[i].heatCause = kind;
        states[i].heatCauseUntil = t + 1;
        emit({
          type: "hazard",
          participantId: states[i].id,
          reason: kind,
          point: { ...bodies[i].body.translation() },
          severity: 0.6,
        });
      }
      if (config.arenaId === "blast") {
        const bomb = bombAt(tick, config.seed);
        if (bomb.blast && bomb.cycle !== lastBomb) {
          lastBomb = bomb.cycle;
          emit({
            type: "hazard",
            reason: "BOMB",
            point: {
              x: bomb.x,
              y: bowlHeight(Math.hypot(bomb.x, bomb.z)) + 0.01,
              z: bomb.z,
            },
            severity: 1,
          });
          states.forEach((s, i) => {
            if (!s.active) return;
            const pos = bodies[i].body.translation(),
              dx = pos.x - bomb.x,
              dz = pos.z - bomb.z,
              r = Math.hypot(dx, dz);
            if (r > BOMB_RADIUS) return;
            const strength = 1 - r / BOMB_RADIUS,
              n =
                r > 0.001
                  ? { x: dx / r, z: dz / r }
                  : { x: i % 2 ? 1 : -1, z: 0 };
            bodies[i].body.applyImpulse(
              {
                x: n.x * 0.055 * strength,
                y: 0.007 * strength,
                z: n.z * 0.055 * strength,
              },
              true,
            );
            const damage = 6 + 14 * strength;
            s.integrity = Math.max(0, s.integrity - damage);
            s.impactDamage += damage;
            spinCeiling[i] *= 1 - 0.12 * strength;
            addHeat(powers[i], 15 * strength);
            s.heatCause = "BLAST";
            s.heatCauseUntil = t + 1;
          });
        }
      }
      // Aggregate the manifold impulse once per pair/contact tier; resting contacts cannot farm damage.
      const pairBest = new Map<
        string,
        typeof hit extends Map<string, infer V> ? V : never
      >();
      for (const h of hit.values()) {
        const k = `${h.a}:${h.b}`,
          prev = pairBest.get(k);
        if (
          !prev ||
          ((h.sa === "tip" || h.sb === "tip") &&
            prev.sa !== "tip" &&
            prev.sb !== "tip") ||
          (h.impulse > prev.impulse && prev.sa !== "tip" && prev.sb !== "tip")
        )
          pairBest.set(k, h);
      }
      for (const [key, h] of pairBest) {
        if (config.teams && config.teams[h.a] === config.teams[h.b]) continue;
        const direction = new Vector3(
          before[h.b].x - before[h.a].x,
          0,
          before[h.b].z - before[h.a].z,
        ).normalize();
        const approach = Math.max(
          0,
          (before[h.a].vx - before[h.b].vx) * direction.x +
            (before[h.a].vz - before[h.b].vz) * direction.z,
        );
        if (
          t - (lastHits.get(key) ?? -99) < 0.3 ||
          h.impulse < 0.0015 ||
          (approach < 0.12 && h.impulse < 0.025)
        )
          continue;
        lastHits.set(key, t);
        const kick = Math.min(0.045, Math.max(0, approach - 0.2) * 0.025);
        for (const [index, sign] of [
          [h.a, -1],
          [h.b, 1],
        ] as const) {
          const guarded = tactics[index].phase === "brace",
            factor =
              (guarded ? TACTICS.braceKnockback : 1) *
              discModifiers(
                discs[index],
                powers[index].phase === "active" && grounded[index],
              ).knockback;
          bodies[index].body.applyImpulse(
            {
              x: direction.x * sign * kick * factor,
              y: Math.min(0.006, kick * 0.12) * factor,
              z: direction.z * sign * kick * factor,
            },
            true,
          );
        }
        for (const [i, other, slot] of [
          [h.a, h.b, h.sa],
          [h.b, h.a, h.sb],
        ] as [number, number, string][]) {
          const s = states[i],
            p = powers[i],
            d = derived[i],
            relative = Math.max(
              0,
              (before[h.a].vx - before[h.b].vx) * h.normal.x +
                (before[h.a].vz - before[h.b].vz) * h.normal.z,
            );
          counterContact(p, t, slot, relative, grounded[i]);
          const tipHit = slot === "tip",
            severity = Math.min(1, approach / 1.4),
            vulnerable =
              slot === "hub"
                ? 1.7
                : slot === "core"
                  ? 1.3
                  : slot === "disc"
                    ? 1.8
                    : 1;
          const base = tipHit
            ? 35 + severity * 35
            : Math.min(10, 1 + approach * 3 + h.impulse * 22) * vulnerable;
          const guard =
            tactics[i].phase === "brace" && !tipHit
              ? TACTICS.braceDamage
              : tactics[i].phase === "recovery"
                ? 1.2
                : 1;
          let damage =
            ((guard * base * (0.8 + derived[other].ratings.attack / 200)) /
              (0.8 + d.ratings.defense / 200)) *
            (1 - protection(p, slot)) *
            (tipHit
              ? 1
              : discModifiers(discs[i], p.phase === "active" && grounded[i])
                  .damage);
          const attack = discProc(
              discs[other],
              powers[other].phase === "active" && grounded[other],
              "attack",
              slot,
              t,
            ),
            defend = discProc(
              discs[i],
              p.phase === "active" && grounded[i],
              "defend",
              slot,
              t,
            );
          damage *= attack.attack;
          if (attack.attack > 1 || attack.heat || attack.shove)
            addHeat(powers[other], 3);
          if (attack.heat) {
            addHeat(p, attack.heat);
            s.heatCause = "SCORCH";
            s.heatCauseUntil = t + 1.5;
          }
          if (defend.reflect) {
            const reflected = damage * defend.reflect;
            states[other].integrity = Math.max(
              0,
              states[other].integrity - reflected,
            );
            states[other].impactDamage += reflected;
            addHeat(p, 3);
          }
          const kickDisc = (
            source: number,
            target: number,
            x: number,
            z: number,
            impulse: number,
          ) => {
            if (!impulse) return;
            const otherBody = bodies[target].body,
              v = otherBody.linvel(),
              m = mass[target].mass,
              cost =
                Math.max(0, (v.x * x + v.z * z) * impulse) +
                (impulse * impulse) / (2 * m),
              paid = -axial(source, -cost),
              ratio = cost > 0 ? Math.min(1, paid / cost) : 1;
            states[source].ledger.driveLossJ += paid;
            spinCeiling[source] = Math.min(
              spinCeiling[source],
              Math.abs(
                physicalOmega(source).dot(
                  UP.clone().applyQuaternion(
                    quat(bodies[source].body.rotation()),
                  ),
                ),
              ),
            );
            otherBody.applyImpulse(
              { x: x * impulse * ratio, y: 0, z: z * impulse * ratio },
              true,
            );
          };
          const away = new Vector3(
            s.xM - states[other].xM,
            0,
            s.zM - states[other].zM,
          ).normalize();
          kickDisc(other, i, away.x, away.z, attack.shove);
          kickDisc(i, i, -away.z, away.x, defend.slip);

          const ordinaryLoss =
            (0.025 + 0.035 * severity) *
              (slot === "disc" ? 1.55 : 1) *
              (tactics[i].phase === "brace" ? 0.7 : 1) *
              (1 - protection(p, slot) * 0.7) +
            (attack.attack > 1 ? 0.04 : 0);
          if (tipHit) tipTraumaUntil[i] = t + 1;
          spinCeiling[i] *= tipHit ? 0.55 : 1 - Math.min(0.12, ordinaryLoss);
          addHeat(p, impactHeat(approach, h.impulse, tipHit));
          s.heatCause = tipHit ? "TIP HIT" : attack.heat ? "SCORCH" : "IMPACT";
          s.heatCauseUntil = t + 1.3;
          s.integrity = Math.max(0, s.integrity - damage);
          s.impactDamage += damage;
          s.contacts++;
          s.lastImpulseNs = h.impulse;
          s.lastContactSlot = tipHit ? "TIP BREAK" : slot;
          addHeat(p, damage * 0.22);
        }
        emit({
          type: "contact",
          severity: Math.min(1, approach / 1.4),
          participantId: states[h.a].id,
          otherId: states[h.b].id,
          impulseNs: h.impulse,
          ownSlot: h.sa,
          otherSlot: h.sb,
          point: h.point,
          normal: h.normal,
        });
      }
      for (let i = 0; i < states.length; i++) {
        const s = states[i],
          b = bodies[i].body,
          p = powers[i];
        if (!s.active) continue;
        // Recovery rotates momentum with the axis; it cannot manufacture axial spin.
        const oldQ = quat(b.rotation()),
          oldAxis = UP.clone().applyQuaternion(oldQ),
          bank = Math.acos(Math.max(-1, Math.min(1, oldAxis.y)));
        let spin = spinCeiling[i];
        const grip = groundNext[i] && bank < 0.85 && !scraping[i];
        if (scraping[i] || bank > 0.85)
          spin *= Math.exp(-dt * (bank > 1.25 ? 1.25 : 0.3));
        const lateral = momenta[i]
          .clone()
          .addScaledVector(oldAxis, -momenta[i].dot(oldAxis))
          .multiplyScalar(
            (groundNext[i] || scraping[i]) &&
              spin > 1100 &&
              t > tipTraumaUntil[i]
              ? 0.72
              : 0.94,
          );
        momenta[i].copy(
          oldAxis
            .clone()
            .multiplyScalar(mass[i].inertia.y * spin)
            .add(lateral),
        );
        if (grip) {
          const corrected = oldQ
            .clone()
            .slerp(
              new Quaternion(),
              (1 + derived[i].ratings.stability / 100) * dt,
            );
          momenta[i].applyQuaternion(
            corrected.clone().multiply(oldQ.clone().invert()),
          );
          b.setRotation(corrected, false);
        }
        const pos = b.translation(),
          v = b.linvel(),
          q = quat(b.rotation()),
          axis = UP.clone().applyQuaternion(q),
          omega = physicalOmega(i).dot(axis),
          tilt = Math.acos(Math.max(-1, Math.min(1, axis.y)));
        grounded[i] = grip;
        const rendered = q
          .clone()
          .multiply(new Quaternion().setFromAxisAngle(UP, s.angleRad));
        s.pose = {
          yM: pos.y,
          q: { x: rendered.x, y: rendered.y, z: rendered.z, w: rendered.w },
          tilt,
          grounded: grounded[i],
        };
        s.xM = pos.x;
        s.zM = pos.z;
        s.vxMps = v.x;
        s.vzMps = v.z;
        s.rpm = (Math.abs(omega) * 30) / Math.PI;
        s.spinEnergyJ = 0.5 * mass[i].inertia.y * omega * omega;
        s.ledger.remainingJ = s.spinEnergyJ;
        s.maxRpm = Math.max(s.maxRpm, s.rpm);
        s.mechanicalEnergyJ = mechanical(i);
        // Contact heating is driven by dissipated work, not by counting solver iterations.
        const dissipation = Math.max(0, before[i].energy - s.mechanicalEnergyJ);
        addHeat(p, Math.min(0.12, dissipation * 0.3) + contactLoss[i]);
        const overspeed = Math.max(0, s.rpm / s.safeRpm - 1),
          stress = overspeed * overspeed * dt * 4 + (p.latched ? dt * 0.4 : 0);
        s.stressDamage += stress;
        s.integrity = Math.max(0, s.integrity - stress);
        s.tactic = tactics[i].phase;
        s.dashReady = Math.min(
          1,
          Math.max(0, 1 - (tactics[i].readyAt - t) / TACTICS.cooldownSeconds),
        );
        s.discActive = p.phase === "active";
        s.discEffect =
          discs[i].noticeUntil > t ? discAbility(config.builds[i]).name : "";
        s.strain = p.strain;
        s.heatC = 25 + p.strain * 0.85;
        s.thermalLatched = p.latched;
        s.wobble = Math.min(1, tilt / 1.3);
        s.powerPhase = p.phase;
        s.powerStatus = powerStatus(
          p,
          t,
          grounded[i] || (t - lastGrip[i] < 0.12 && tilt < 0.52),
          tactics[i].phase,
        );
        s.powerCooldownSeconds = Math.max(0, p.readyAt - t);
        s.dischargeActive = p.phase !== "idle";
        s.chargeJ = Math.max(0, p.reserve);
        s.dischargeReady =
          p.phase === "idle"
            ? Math.min(
                1,
                Math.max(
                  0,
                  1 -
                    (p.readyAt - t) /
                      (p.readyAt === 6 ? 6 : p.family.power.cooldownMs / 1000),
                ),
              )
            : 0;
        if ((s.heatCauseUntil ?? 0) < t) s.heatCause = "";
        s.limiter = p.latched
          ? "OVERHEATED"
          : p.reserve + 1e-9 < p.family.power.costJ
            ? "CORE EMPTY"
            : !grounded[i]
              ? scraping[i]
                ? "SCRAPING"
                : "AIRBORNE"
              : "";
        s.spinOutSeconds =
          s.rpm < 350 || tilt > 1.35
            ? s.spinOutSeconds + dt
            : Math.max(0, s.spinOutSeconds - dt * 2);
        const ringOut =
          !inBounds(config.arenaId, pos.x, pos.z) || pos.y < -0.12;
        if (ringOut || s.integrity <= 0 || s.spinOutSeconds > 2.5) {
          s.active = false;
          s.eliminatedBy = ringOut
            ? "ring-out"
            : s.integrity <= 0
              ? "burst"
              : "spin-out";
          s.dischargeActive = false;
          b.setEnabled(false);
          emit({
            type: "eliminated",
            participantId: s.id,
            reason: s.eliminatedBy,
          });
        }
        if (
          ![pos.x, pos.y, pos.z, s.rpm, s.integrity, s.strain].every(
            Number.isFinite,
          )
        )
          throw Error("Nonfinite 3D simulation state");
      }
      const survivors = states.filter((s) => s.active);
      if (config.teams) {
        const alive = new Set(survivors.map((s) => s.team));
        if (alive.size <= 1) {
          const winner = survivors[0];
          result = {
            winnerId: winner?.id ?? null,
            ...(winner ? { winnerTeam: winner.team } : {}),
            reason: winner ? "spin-out" : "draw",
            tick,
          };
        } else if (t >= duration) {
          const score = (team: number) =>
              states
                .filter((s) => s.team === team)
                .reduce(
                  (n, s) =>
                    n +
                    (s.active
                      ? (s.integrity / s.maxIntegrity) * 0.6 +
                        Math.min(1, s.spinEnergyJ / s.initialSpinEnergyJ) * 0.4
                      : 0),
                  0,
                ),
            a = score(0),
            b = score(1),
            tied = Math.abs(a - b) < 1e-6,
            team = a > b ? 0 : 1;
          result = {
            winnerId: tied ? null : survivors.find((s) => s.team === team)!.id,
            ...(!tied ? { winnerTeam: team } : {}),
            reason: tied ? "draw" : "timeout",
            tick,
          };
        }
      } else {
        if (survivors.length <= 1)
          result = {
            winnerId: survivors[0]?.id ?? null,
            reason: survivors.length
              ? states.find((s) => !s.active)!.eliminatedBy!
              : "draw",
            tick,
          };
        else if (t >= duration) {
          const score = (s: BladeState) =>
              (s.integrity / s.maxIntegrity) * 0.6 +
              Math.min(1, s.spinEnergyJ / s.initialSpinEnergyJ) * 0.4,
            rank = [...survivors].sort((a, b) => score(b) - score(a)),
            tied = Math.abs(score(rank[0]) - score(rank[1])) < 1e-6;
          result = {
            winnerId: tied ? null : rank[0].id,
            reason: tied ? "draw" : "timeout",
            tick,
          };
        }
      }

      if (result)
        emit({
          type: "result",
          participantId: result.winnerId ?? undefined,
          reason: result.reason,
        });
    },
    forfeit(id: string) {
      const i = states.findIndex((s) => s.id === id);
      if (i < 0 || !states[i].active) return;
      states[i].active = false;
      states[i].forfeited = true;
      states[i].rpm = 0;
      states[i].ledger.passiveLossJ += states[i].spinEnergyJ;
      states[i].spinEnergyJ = states[i].ledger.remainingJ = 0;
      states[i].limiter = "LEFT";
      states[i].eliminatedBy = "spin-out";
      states[i].dischargeActive = false;
      states[i].discActive = false;
      states[i].discEffect = "";
      states[i].powerPhase = "idle";
      bodies[i].body.setEnabled(false);
      emit({ type: "eliminated", participantId: id, reason: "disconnect" });
    },
    snapshot() {
      if (disposed) throw Error("Disposed match");
      return structuredClone({ tick, blades: states, result });
    },
    drainEvents() {
      return events.splice(0);
    },
    dispose() {
      if (!disposed) {
        disposed = true;
        world.free();
        live--;
        events.length = 0;
      }
    },
  };
}
