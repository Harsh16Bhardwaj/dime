import { initPhysics3D, createMatch3D } from "./physics3d";
import RAPIER from "@dimforge/rapier2d-compat";
import { CATALOGUE_VERSION } from "../domain/catalogue";
import { coefficients, deriveBuild } from "../domain/build";
import { createRandom } from "./random";
import { normalizeInput, ZERO_INPUT } from "./input";
import { budgetDrive, passiveLoss } from "./energy";
import { discharge } from "./discharge";
import { thermalStep } from "./thermal";
import { strike, noImpact, addImpact, applyImpact } from "./combat";
import { rimSegments, rpmFromEnergy, TUNING } from "./tuning";
import type {
  BladeState,
  ControlInput,
  GameEvent,
  MatchConfig,
  MatchEngine,
  MatchResult,
  MatchSnapshot,
} from "./contracts";
let initialized = false;
let worldsCreated = 0, worldsDisposed = 0;
export const physicsDiagnostics = () => ({ created: worldsCreated, disposed: worldsDisposed, active: worldsCreated - worldsDisposed });
let loading: Promise<void> | undefined;
export function initPhysics(): Promise<void> {
  if (!loading)
    loading = Promise.all([RAPIER.init(), initPhysics3D()])
      .then(() => {
        initialized = true;
      })
      .catch((error) => {
        loading = undefined;
        throw error;
      });
  return loading;
}
function freezeDeep<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.freeze(value);
    for (const v of Object.values(value)) freezeDeep(v);
  }
  return value;
}
export function createMatch(source: MatchConfig): MatchEngine {
  if (source.engineVersion === "3d-1") return createMatch3D(source);
  if (!initialized)
    throw new Error("Await initPhysics() before creating a match");
  if (
    source.catalogueVersion !== CATALOGUE_VERSION ||
    source.tuningVersion !== TUNING.version
  )
    throw new Error("Replay/catalogue version mismatch");
  if (source.builds.length < 2 || source.builds.length > 4)
    throw new Error("Practice requires 2–4 builds");
  const random = createRandom(source.seed);
  const derived = source.builds.map(deriveBuild);
  const duration = source.durationSeconds ?? TUNING.defaultDurationSeconds;
  if (
    !Number.isFinite(duration) ||
    duration < TUNING.fixedDtSeconds ||
    duration > 90
  )
    throw new Error("Invalid match duration");
  const config = freezeDeep(structuredClone(source));
  // Validate all launch/fixture values before allocating a WASM world.
  const starts = derived.map((d, i) => {
    const theta = (i * Math.PI * 2) / derived.length;
    const launch = config.launches?.[i] ?? {
      power: 0.9,
      aimRad: theta + (random() - 0.5) * 0.28,
    };
    if (
      !Number.isFinite(launch.power) ||
      launch.power < 0.25 ||
      launch.power > 1 ||
      !Number.isFinite(launch.aimRad)
    )
      throw new Error("Invalid launch");
    const spin =
      TUNING.launchEnergyJ * launch.power ** 2 * TUNING.spinAllocation;
    const speed = Math.min(
      TUNING.launchSpeedMps * launch.power,
      Math.sqrt(
        (2 * (TUNING.launchEnergyJ * launch.power ** 2 - spin)) / d.massKg,
      ),
    );
    // Seeded release tolerance, narrower with a stable assembly; no hidden bonus energy.
    const aim = launch.aimRad + (random() - 0.5) * 0.12 * (1 - d.ratings.stability / 100);
    const initial = {
      xM: -Math.cos(theta) * 0.34,
      zM: -Math.sin(theta) * 0.34,
      vxMps: Math.cos(aim) * speed,
      vzMps: Math.sin(aim) * speed,
      spinEnergyJ: spin,
      heatC: TUNING.ambientC,
      integrity: coefficients(d.ratings).maxIntegrity,
      chargeJ: d.core.capacityJ,
      ...config.initial?.[i],
    };
    if (
      !Object.values(initial).every(Number.isFinite) ||
      initial.spinEnergyJ < 0 ||
      initial.heatC < TUNING.ambientC || initial.heatC > 200 ||
      initial.integrity < 0 || initial.integrity > coefficients(d.ratings).maxIntegrity ||
      initial.chargeJ < 0 || initial.chargeJ > d.core.capacityJ ||
      Math.hypot(initial.xM, initial.zM) > 1.1 ||
      Math.hypot(initial.vxMps, initial.vzMps) > 15 ||
      rpmFromEnergy(initial.spinEnergyJ, d.axialInertiaKgM2) > TUNING.hardRpm
    )
      throw new Error("Invalid initial state");
    return initial;
  });
  const world = new RAPIER.World({ x: 0, y: 0 });
  worldsCreated++;
  world.timestep = TUNING.fixedDtSeconds;
  world.integrationParameters.maxCcdSubsteps = 4;
  const queue = new RAPIER.EventQueue(true);
  for (const segment of rimSegments())
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(segment.halfLength, TUNING.rimHalfThicknessM)
        .setTranslation(segment.x, segment.z)
        .setRotation(segment.angle)
        .setRestitution(0.65)
        .setFriction(0.15),
    );
  const bodies = derived.map((d, i) => {
    const s = starts[i];
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(s.xM, s.zM)
        .setLinvel(s.vxMps, s.vzMps)
        .lockRotations()
        .setCcdEnabled(true)
        .setSoftCcdPrediction(0.55)
        .setCanSleep(false),
    );
    const collider = world.createCollider(
      RAPIER.ColliderDesc.ball(d.radiusM)
        .setMass(d.massKg)
        .setRestitution(0.65)
        .setFriction(0.2)
        .setActiveEvents(
          RAPIER.ActiveEvents.COLLISION_EVENTS |
            RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS,
        )
        .setContactForceEventThreshold(0),
      body,
    );
    return { body, collider };
  });
  const colliderIds = new Map(bodies.map((p, i) => [p.collider.handle, i]));
  const states: BladeState[] = starts.map((s, i) => ({
    id: i === 0 ? "player" : i === 1 ? "rival" : `blade-${i + 1}`,
    ...s,
    angleRad: 0,
    rpm: rpmFromEnergy(s.spinEnergyJ, derived[i].axialInertiaKgM2),
    maxIntegrity: coefficients(derived[i].ratings).maxIntegrity,
    safeRpm: coefficients(derived[i].ratings).safeRpm,
    wobble: 0, stressDamage: 0, impactDamage: 0,
    dischargeActive: false, dischargeReady: 0, dischargeHeld: false, dischargeRest: 0.2,
    thermalLatched: s.heatC >= 100, limiter: "",
    active: true,
    spinOutSeconds: 0,
    eliminatedBy: null,
    forceX: 0,
    forceZ: 0,
    inputX: 0,
    inputZ: 0,
    contacts: 0,
    lastImpulseNs: 0,
    initialSpinEnergyJ: s.spinEnergyJ,
    maxRpm: rpmFromEnergy(s.spinEnergyJ, derived[i].axialInertiaKgM2),
    ledger: {
      initialJ: s.spinEnergyJ,
      passiveLossJ: 0,
      driveLossJ: 0,
      contactLossJ: 0, transferredJ: 0, consumedChargeJ: 0, couplingLossJ: 0,
      remainingJ: s.spinEnergyJ,
    },
  }));
  let tick = 0,
    result: MatchResult | null = null,
    disposed = false,
    eventSerial = 0;
  const events: GameEvent[] = [],
    lastHit = new Map<string, number>();
  const emit = (event: Omit<GameEvent, "id" | "tick">) =>
    events.push({ id: `${config.seed}:${++eventSerial}`, tick, ...event });
  const assertLive = () => {
    if (disposed) throw new Error("Match is disposed");
  };
  return {
    config,
    step(dt: number, inputs: Readonly<Record<string, ControlInput>>) {
      assertLive();
      if (Math.abs(dt - TUNING.fixedDtSeconds) > 1e-12 || !Number.isFinite(dt))
        throw new Error("Engine accepts fixed 1/60 second ticks only");
      if (result) return;
      tick++;
      const before = states.map((s) => ({ ...s }));
      const effects = states.map(noImpact);
      const heat = states.map(() => 0);
      for (let i = 0; i < states.length; i++) {
        const s = states[i],
          d = derived[i],
          c = coefficients(d.ratings),
          body = bodies[i].body;
        if (!s.active) continue;
        const raw = inputs[s.id] ?? ZERO_INPUT,
          input = normalizeInput(raw.x, raw.z);
        const couplingBefore = s.ledger.couplingLossJ;
        if (!s.dischargeActive) s.dischargeReady = Math.min(1, s.dischargeReady + dt / 6);
        const dischargeEvent = discharge(s, d, !!raw.discharge, dt);
        heat[i] += s.ledger.couplingLossJ - couplingBefore;
        if (dischargeEvent.started) emit({ type: "discharge-started", participantId: s.id });
        if (dischargeEvent.stopped) emit({ type: "discharge-stopped", participantId: s.id });
        if (dischargeEvent.limited) emit({ type: "discharge-limited", participantId: s.id, reason: s.limiter });
        s.inputX = input.x;
        s.inputZ = input.z;
        const passive = Math.min(s.spinEnergyJ, passiveLoss(s.spinEnergyJ, d, dt)
          * (1 + s.wobble * 1.5 + Math.max(0, s.heatC - 55) * 0.003));
        s.spinEnergyJ -= passive;
        s.ledger.passiveLossJ += passive;
        heat[i] += passive * 0.15;
        const speed = Math.hypot(s.vxMps, s.vzMps),
          r = Math.hypot(s.xM, s.zM);
        const bowl = r < 1 ? -TUNING.bowlAccelerationPerM : 0;
        const extX =
            d.massKg * (s.xM * bowl - s.vxMps * TUNING.translationDrag * speed),
          extZ =
            d.massKg * (s.zM * bowl - s.vzMps * TUNING.translationDrag * speed);
        const spinFactor = Math.min(1.2, Math.sqrt(s.spinEnergyJ / 8.5));
        const outwardWork = input.x * s.vxMps + input.z * s.vzMps;
        const speedFactor =
          outwardWork > 0
            ? Math.max(0, 1 - (speed / TUNING.maxDriveSpeedMps) ** 4)
            : 1;
        const force =
          TUNING.driveMaxForceN * c.gripFactor * spinFactor * speedFactor * (1 - 0.45 * s.wobble);
        const drive = budgetDrive(
          input.x * force,
          input.z * force,
          s.vxMps + (extX * dt) / (2 * d.massKg),
          s.vzMps + (extZ * dt) / (2 * d.massKg),
          d.massKg,
          s.spinEnergyJ,
          dt,
        );
        s.spinEnergyJ = Math.max(0, s.spinEnergyJ - drive.lossJ);
        s.ledger.driveLossJ += drive.lossJ;
        heat[i] += drive.lossJ * 0.15;
        s.ledger.remainingJ = s.spinEnergyJ;
        s.forceX = drive.fx;
        s.forceZ = drive.fz;
        body.resetForces(false);
        body.addForce({ x: extX + drive.fx, y: extZ + drive.fz }, true);
      }
      world.step(queue);
      // Freeze post-transfer/pre-contact axial states; aggregate all simultaneous hits.
      const combatBefore = states.map(s => ({ ...s }));
      const started = new Map<string, { a: number; b: number }>(),
        impulses = new Map<string, number>();
      const pair = (a: number, b: number) =>
        a < b ? `${a}:${b}` : `${b}:${a}`;
      queue.drainCollisionEvents((a, b, start) => {
        if (start) started.set(pair(a, b), { a, b });
      });
      queue.drainContactForceEvents((event) => {
        const key = pair(event.collider1(), event.collider2());
        impulses.set(
          key,
          (impulses.get(key) ?? 0) + event.totalForceMagnitude() * dt,
        );
      });
      for (const [key, { a, b }] of started) {
        const ia = colliderIds.get(a),
          ib = colliderIds.get(b),
          impulse = impulses.get(key) ?? 0;
        if (ia === undefined && ib === undefined) continue;
        if (ia !== undefined && ib !== undefined) {
          if (!states[ia].active || !states[ib].active) continue;
          const av = before[ia],
            bv = before[ib],
            dx = bv.xM - av.xM,
            dz = bv.zM - av.zM,
            distance = Math.hypot(dx, dz);
          const approach =
            distance > 0
              ? ((av.vxMps - bv.vxMps) * dx + (av.vzMps - bv.vzMps) * dz) /
                distance
              : 0;
          if (
            approach < TUNING.minimumImpactSpeedMps ||
            (tick - (lastHit.get(key) ?? -1000)) * dt <
              TUNING.impactRepeatSeconds
          )
            continue;
          lastHit.set(key, tick);
          states[ia].contacts++;
          states[ib].contacts++;
          states[ia].lastImpulseNs = impulse;
          states[ib].lastImpulseNs = impulse;
          const alignment = Math.min(1, approach / Math.max(approach,
            Math.hypot(av.vxMps - bv.vxMps, av.vzMps - bv.vzMps)));
          addImpact(effects[ib], strike(combatBefore[ia], derived[ia], derived[ib], impulse, alignment));
          addImpact(effects[ia], strike(combatBefore[ib], derived[ib], derived[ia], impulse, alignment));
          for (const index of [ia, ib]) addImpact(effects[index], {
            lossJ: 0.12 * Math.min(2, impulse / 0.035) * derived[index].selfStress,
            damage: 0.35 * Math.min(2, impulse / 0.035) * derived[index].selfStress, wobble: 0 });
          emit({
            type: "contact",
            participantId: states[ia].id,
            otherId: states[ib].id,
            impulseNs: impulse,
          });
        } else {
          const index = (ia ?? ib)!;
          if (impulse < 0.001 || (tick - (lastHit.get(key) ?? -1000)) * dt < TUNING.impactRepeatSeconds) continue;
          lastHit.set(key, tick);
          addImpact(effects[index], { lossJ: Math.min(0.12, impulse * 2), damage: Math.min(1, impulse * 8), wobble: 0.03 });
          emit({
            type: "wall-contact",
            participantId: states[(ia ?? ib)!].id,
            impulseNs: impulse,
          });
        }
      }
      for (let i = 0; i < states.length; i++) {
        const s = states[i],
          body = bodies[i].body;
        if (!s.active) continue;
        heat[i] += applyImpact(s, effects[i]);
        thermalStep(s, derived[i], heat[i], dt);
        s.ledger.remainingJ = s.spinEnergyJ;
        const pos = body.translation(),
          vel = body.linvel();
        s.xM = pos.x;
        s.zM = pos.y;
        s.vxMps = vel.x;
        s.vzMps = vel.y;
        const omega = Math.sqrt(
          (2 * s.spinEnergyJ) / derived[i].axialInertiaKgM2,
        );
        s.rpm = rpmFromEnergy(s.spinEnergyJ, derived[i].axialInertiaKgM2);
        s.maxRpm = Math.max(s.maxRpm, s.rpm);
        s.angleRad = (s.angleRad + omega * dt) % (2 * Math.PI);
        s.spinOutSeconds =
          s.rpm < TUNING.spinOutRpm ? s.spinOutSeconds + dt : 0;
        const ringOut =
          Math.hypot(s.xM, s.zM) >
          TUNING.rimRadiusM + TUNING.rimHalfThicknessM + derived[i].radiusM;
        if (
          ringOut ||
          s.integrity <= 0 ||
          s.spinEnergyJ === 0 ||
          s.spinOutSeconds + 1e-12 >= TUNING.spinOutDelaySeconds
        ) {
          s.active = false;
          s.eliminatedBy = ringOut ? "ring-out" : s.integrity <= 0 ? "burst" : "spin-out";
          s.dischargeActive = false;
          body.setEnabled(false);
          emit({
            type: "eliminated",
            participantId: s.id,
            reason: s.eliminatedBy,
          });
        }
        for (const value of [
          s.xM,
          s.zM,
          s.vxMps,
          s.vzMps,
          s.rpm,
          s.spinEnergyJ,
          s.angleRad,
          s.integrity, s.heatC, s.chargeJ, s.wobble,
        ])
          if (!Number.isFinite(value))
            throw new Error("Nonfinite simulation state");
      }
      const active = states.filter((s) => s.active);
      if (active.length <= 1) {
        const eliminated = states.filter((s) => !s.active);
        result = {
          winnerId: active[0]?.id ?? null,
          reason:
            active.length === 0
              ? "draw"
              : eliminated[eliminated.length - 1].eliminatedBy!,
          tick,
        };
      } else if (tick * dt + 1e-12 >= duration) {
        const score = (s: BladeState) =>
          0.5 *
            (s.initialSpinEnergyJ > 0
              ? s.spinEnergyJ / s.initialSpinEnergyJ
              : 0) +
          0.5 * s.integrity / s.maxIntegrity;
        const ranked = [...active].sort((a, b) => score(b) - score(a));
        const tied = Math.abs(score(ranked[0]) - score(ranked[1])) < 1e-6;
        result = {
          winnerId: tied ? null : ranked[0].id,
          reason: tied ? "draw" : "timeout",
          tick,
        };
      }
      if (result)
        emit({
          type: "result",
          participantId: result.winnerId ?? undefined,
          reason: result.reason,
        });
    },
    snapshot(): MatchSnapshot {
      assertLive();
      return structuredClone({ tick, blades: states, result });
    },
    drainEvents() {
      assertLive();
      return events.splice(0);
    },
    dispose() {
      if (!disposed) {
        disposed = true;
        queue.free();
        world.free();
        worldsDisposed++;
        events.length = 0;
        lastHit.clear();
      }
    },
  };
}
