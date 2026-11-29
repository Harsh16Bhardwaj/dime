import { ArenaAtmosphere } from "./ArenaAtmosphere";
import { cameraPlan } from "./camera";
import type { CameraView } from "./camera";
import { setCameraYaw } from "../engine/input";
import { WildStadium } from "./WildStadium";
import { outline } from "../engine/stadiums";
import { ArenaDetails } from "./ArenaDetails";
import { ShowroomSparks } from "./ShowroomSparks";
import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { PMREMGenerator } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { DoubleSide, Vector2 } from "three";
import type { Group, OrthographicCamera } from "three";
import type { BladeBuild } from "../domain/catalogue";
import { STARTER, CHALLENGER } from "../domain/catalogue";
import { TUNING, bowlHeight } from "../engine/tuning";
import type { RenderSession } from "../engine/session";
import type { ControlInput, MatchSnapshot } from "../engine/contracts";
import { ZERO_INPUT } from "../engine/input";
import type { Mesh, MeshBasicMaterial } from "three";
import { Blade } from "./BladeModel";
export { Blade } from "./BladeModel";
import { ArenaEffects } from "./ArenaEffects";
import { ArenaAudio } from "./audio";

class SceneBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="webgl-error" role="alert">
        <strong>The 3D view couldn’t start.</strong>
        <p>
          Enable hardware acceleration or try a WebGL 2 capable browser, then
          reload. This preview requires real WebGL.
        </p>
        <button onClick={() => window.location.reload()}>Reload view</button>
      </div>
    ) : (
      this.props.children
    );
  }
}
function StudioEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl),
      room = new RoomEnvironment(),
      target = pmrem.fromScene(room, 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.48;
    return () => {
      scene.environment = null;
      target.dispose();
      room.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}
function ContextLifecycle({ onLost }: { onLost: () => void }) {
  const { gl } = useThree();
  useEffect(() => {
    const canvas = gl.domElement;
    const lost = (event: Event) => {
      event.preventDefault();
      onLost();
    };
    canvas.addEventListener("webglcontextlost", lost);
    return () => canvas.removeEventListener("webglcontextlost", lost);
  }, [gl, onLost]);
  return null;
}
function CameraRig({
  workshop,
  thumbnail,
  onMetrics,
  hero = false,
  practice,
  exploded = false,
  cameraView = "auto",
  reducedMotion = false,
  companion = false,
}: {
  workshop: boolean;
  thumbnail: boolean;
  onMetrics: (calls: number, triangles: number) => void;
  hero?: boolean;
  practice?: RenderSession;
  exploded?: boolean;
  cameraView?: CameraView;
  reducedMotion?: boolean;
  companion?: boolean;
}) {
  const { camera, size, gl } = useThree();
  const last = useRef(0);
  useEffect(() => {
    const c = camera as OrthographicCamera;
    c.zoom = workshop
      ? Math.min(
          size.width /
            (companion ? 0.22 : thumbnail ? 0.105 : hero ? 0.11 : 0.13),
          size.height /
            (exploded ? 0.19 : thumbnail ? 0.11 : hero ? 0.12 : 0.125),
        )
      : Math.min(size.width / 2.08, size.height / 1.25);
    c.updateProjectionMatrix();
    if (!workshop) return;
    if (!hero && !thumbnail)
      camera.position.set(0.14, exploded ? 0.055 : 0.13, 0.17);
    const controls = new OrbitControls(camera, gl.domElement);
    controls.target.set(
      0,
      hero ? 0.03 : thumbnail ? 0.019 : exploded ? 0.06 : 0.025,
      0,
    );
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.minZoom = c.zoom * 0.65;
    controls.maxZoom = c.zoom * 1.8;
    controls.minPolarAngle = 0.12;
    controls.maxPolarAngle = Math.PI / 2;
    controls.update();
    return () => controls.dispose();
  }, [camera, size, gl, workshop, thumbnail, hero, exploded, companion]);
  useFrame(({ clock, gl }, dt) => {
    if (!workshop && practice) {
      const baseYaw = Math.atan2(1.1, 3.2),
        yaw =
          baseYaw +
          (cameraView === "auto" && !reducedMotion
            ? Math.sin(clock.elapsedTime * 0.12) * 0.035
            : 0),
        plan = cameraPlan(
          practice.current.blades,
          size.width,
          size.height,
          cameraView,
          yaw,
        ),
        c = camera as OrthographicCamera,
        blend = 1 - Math.exp(-Math.min(dt, 0.05) * 4),
        zoomBlend =
          1 - Math.exp(-Math.min(dt, 0.05) * (plan.zoom < c.zoom ? 12 : 3));
      c.zoom += (plan.zoom - c.zoom) * zoomBlend;
      const targetX = plan.x + Math.sin(yaw) * plan.distance,
        targetZ = plan.z + Math.cos(yaw) * plan.distance;
      c.position.x += (targetX - c.position.x) * blend;
      c.position.y += (plan.height - c.position.y) * blend;
      c.position.z += (targetZ - c.position.z) * blend;
      const actualYaw = Math.atan2(
        c.position.x - plan.x,
        c.position.z - plan.z,
      );
      setCameraYaw(actualYaw);
      c.lookAt(plan.x, plan.y, plan.z);
      c.updateProjectionMatrix();
    }

    if (clock.elapsedTime - last.current > 1) {
      last.current = clock.elapsedTime;
      onMetrics(gl.info.render.calls, gl.info.render.triangles);
    }
  });
  return null;
}
function Stadium({
  showPreview = true,
  practice,
}: {
  showPreview?: boolean;
  practice?: RenderSession;
}) {
  const points = useMemo(
    () =>
      Array.from({ length: 33 }, (_, i) => {
        const r = (i / 32) * 0.9;
        return new Vector2(r, bowlHeight(r));
      }),
    [],
  );
  if (outline(practice?.engine.config.arenaId))
    return (
      <WildStadium id={practice!.engine.config.arenaId!} practice={practice} />
    );
  return (
    <group>
      <ArenaDetails id={practice?.engine.config.arenaId} practice={practice} />
      <mesh position={[0, -0.043, 0]}>
        <cylinderGeometry args={[0.97, 0.9, 0.055, 96]} />
        <meshStandardMaterial color="#0c1422" roughness={0.85} />
      </mesh>
      <mesh receiveShadow>
        <latheGeometry args={[points, 128]} />
        <meshStandardMaterial
          color="#101b1e"
          metalness={0.42}
          roughness={0.8}
          side={DoubleSide}
        />
      </mesh>
      {[0.25, 0.55, 0.825].map((r, i) => (
        <mesh
          key={r}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, bowlHeight(r) + 0.001, 0]}
        >
          <torusGeometry args={[r, i === 2 ? 0.002 : 0.001, 4, 96]} />
          <meshStandardMaterial
            color={i === 2 ? "#63837d" : "#385352"}
            roughness={0.85}
          />
        </mesh>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
        <ringGeometry args={[0.02, 0.023, 32]} />
        <meshBasicMaterial color="#d46e3b" />
      </mesh>
      {Array.from({ length: 4 }, (_, i) => {
        const a = (i * Math.PI) / 2;
        return (
          <group key={i} rotation={[0, a, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.081, 0]}>
              <torusGeometry args={[0.915, 0.025, 8, 28, Math.PI / 2 - 0.18]} />
              <meshStandardMaterial color="#34464b" roughness={0.75} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.078, 0]}>
              <ringGeometry
                args={[0.868, 0.95, 10, 1, Math.PI / 2 - 0.18, 0.18]}
              />
              <meshStandardMaterial
                color="#b7a77a"
                side={DoubleSide}
                roughness={0.85}
              />
            </mesh>
          </group>
        );
      })}
      {showPreview &&
        [
          [-0.3, 0.12],
          [0.28, -0.18],
        ].map(([x, z], i) => (
          <group
            key={i}
            position={[x, bowlHeight(Math.hypot(x, z)) + 0.002, z]}
          >
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0003, 0]}>
              <circleGeometry args={[0.042, 32]} />
              <meshBasicMaterial
                color={i === 0 ? "#bdcbdc" : "#e5caba"}
                transparent
                opacity={0.35}
              />
            </mesh>
            <Blade build={i === 0 ? STARTER : CHALLENGER} />
          </group>
        ))}
    </group>
  );
}
function RunningBlade({
  practice,
  index,
  reducedMotion,
}: {
  practice: RenderSession;
  index: number;
  reducedMotion: boolean;
}) {
  const anchor = useRef<Group>(null),
    rotor = useRef<Group>(null),
    indicator = useRef<Mesh>(null),
    blur = useRef<Mesh>(null),
    burst = useRef(0),
    dischargeOn = useRef(false),
    visualPhase = useRef(0),
    exitAge = useRef(0),
    owner = useRef(practice);
  useFrame((_, dt) => {
    if (owner.current !== practice) {
      burst.current = 0;
      exitAge.current = 0;
      owner.current = practice;
    }
    const current = (practice.renderCurrent ?? practice.current).blades[index],
      previous = (practice.renderPrevious ?? practice.previous).blades[index];
    if (!current || !previous || !anchor.current || !rotor.current) return;
    anchor.current.visible = !current.forfeited;
    const a = practice.renderAlpha ?? practice.alpha;
    if (indicator.current)
      (indicator.current.material as MeshBasicMaterial).color.set(
        current.tactic === "brace"
          ? "#b3f1cc"
          : current.tactic === "dash"
            ? "#ffb94b"
            : current.tactic === "recovery"
              ? "#ad6a59"
              : index === 0 || current.team === 0
                ? "#73d6cc"
                : "#e49c59",
      );
    if (!practice.paused && !current.active && !reducedMotion) {
      if (current.eliminatedBy === "burst")
        burst.current = Math.min(1, burst.current + dt * 2.5);
      if (current.eliminatedBy === "ring-out")
        exitAge.current = Math.min(0.65, exitAge.current + dt);
    }
    const x =
      previous.xM +
      (current.xM - previous.xM) * a +
      current.vxMps * exitAge.current;
    const z =
      previous.zM +
      (current.zM - previous.zM) * a +
      current.vzMps * exitAge.current;
    anchor.current.position.set(
      x,
      bowlHeight(Math.min(0.96, Math.hypot(x, z))) +
        0.002 -
        exitAge.current ** 2 * 0.5 +
        (practice.current.tick === 0
          ? (1 - practice.launchProgress) * 0.24
          : 0),
      z,
    );
    if (current.pose) {
      const p = current.pose,
        old = previous.pose ?? p;
      anchor.current.position.y =
        old.yM +
        (p.yM - old.yM) * a +
        (practice.current.tick === 0
          ? (1 - practice.launchProgress) * 0.24
          : 0);
      anchor.current.rotation.set(0, 0, 0);
      rotor.current.quaternion.set(p.q.x, p.q.y, p.q.z, p.q.w);
      // Readable spin phase avoids high-RPM strobing while physics RPM stays on the HUD.
      if (!practice.paused && current.active && !reducedMotion)
        visualPhase.current +=
          Math.min(dt, 0.05) * (12 + Math.min(18, current.rpm / 500));
      rotor.current.rotateY(visualPhase.current - current.angleRad);
      dischargeOn.current = current.dischargeActive && !practice.paused;
      if (blur.current)
        (blur.current.material as MeshBasicMaterial).opacity = reducedMotion
          ? 0
          : Math.min(0.12, current.rpm / 90000);
      return;
    }
    // Integrate the actual axial phase across the tick. Blur handles visual aliasing.
    rotor.current.rotation.y = reducedMotion
      ? 0
      : practice.paused ||
          !current.active ||
          practice.current.tick === practice.previous.tick
        ? current.angleRad
        : previous.angleRad +
          ((current.rpm * Math.PI) / 30) * TUNING.fixedDtSeconds * a;
    dischargeOn.current = current.dischargeActive && !practice.paused;
    const visualTilt = Math.max(
      current.wobble,
      Math.max(0, 1 - current.rpm / 2000) * 0.4,
    );
    anchor.current.rotation.z = reducedMotion
      ? 0
      : visualTilt * 0.25 * Math.sin(current.angleRad);
    if (blur.current)
      (blur.current.material as MeshBasicMaterial).opacity = reducedMotion
        ? 0
        : Math.min(0.18, Math.max(0, (current.rpm - 4500) / 40000));
  });
  return (
    <group ref={anchor}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0004, 0]}>
        <circleGeometry args={[0.042, 24]} />
        <meshBasicMaterial
          color={index === 0 ? "#718dbb" : "#b58c69"}
          transparent
          opacity={0.25}
        />
      </mesh>
      <mesh
        ref={indicator}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.001, 0]}
      >
        <ringGeometry args={[0.044, 0.048, 32]} />
        <meshBasicMaterial
          color={["#73d6cc", "#e49c59", "#6c9c58", "#a064c9"][index]}
        />
      </mesh>
      <group ref={rotor}>
        <Blade
          build={practice.engine.config.builds[index]}
          burstProgress={burst}
          dischargeOn={dischargeOn}
          reducedMotion={reducedMotion}
        />
      </group>
      <mesh ref={blur} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.027, 0]}>
        <ringGeometry args={[0.017, 0.033, 48]} />
        <meshBasicMaterial
          color={index === 0 ? "#6092e5" : "#ffbe7a"}
          transparent
          opacity={0}
          depthWrite={false}
          side={DoubleSide}
        />
      </mesh>
    </group>
  );
}
function Simulation({
  practice,
  input,
  onHud,
  reducedMotion,
  audio,
}: {
  practice: RenderSession;
  input: () => ControlInput;
  onHud: (state: MatchSnapshot) => void;
  reducedMotion: boolean;
  audio?: ArenaAudio;
}) {
  useFrame((_, dt) => {
    if (
      practice.current.tick === 0 &&
      practice.paused &&
      practice.pauseReason === "Launch countdown"
    )
      practice.launchProgress = Math.min(1, practice.launchProgress + dt / 2.9);
    practice.advance(dt, input(), onHud);
    const player = practice.current.blades[0];
    audio?.update(
      practice.events,
      player.rpm,
      player.dischargeActive,
      practice.paused,
    );
  }, -1);
  return (
    <>
      {practice.current.blades.map((b, index) => (
        <RunningBlade
          key={b.id}
          practice={practice}
          index={index}
          reducedMotion={reducedMotion}
        />
      ))}
    </>
  );
}
function FrameQuality({
  practice,
  quality,
}: {
  practice?: RenderSession;
  quality: "auto" | "low";
}) {
  const { gl, setDpr } = useThree(),
    frames = useRef<number[]>([]),
    lastChange = useRef(0);
  useEffect(() => {
    setDpr(quality === "low" ? 1 : Math.min(1.5, window.devicePixelRatio));
    frames.current = [];
  }, [quality, setDpr]);
  useFrame(({ clock }, dt) => {
    if (document.hidden || dt <= 0) return;
    frames.current.push(dt * 1000);
    if (frames.current.length < 120) return;
    const sample = frames.current,
      mean = sample.reduce((a, b) => a + b, 0) / sample.length;
    const dpr = gl.getPixelRatio();
    if (practice)
      practice.presentation = {
        fps: 1000 / mean,
        meanFrameMs: mean,
        p95FrameMs: [...sample].sort((a, b) => a - b)[
          Math.floor(sample.length * 0.95)
        ],
        dpr,
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
      };
    if (quality === "auto" && clock.elapsedTime - lastChange.current > 8) {
      if (mean > 26 && dpr > 1) {
        setDpr(Math.max(1, dpr - 0.25));
        lastChange.current = clock.elapsedTime;
      } else if (mean < 17 && dpr < Math.min(1.5, window.devicePixelRatio)) {
        setDpr(Math.min(1.5, window.devicePixelRatio, dpr + 0.25));
        lastChange.current = clock.elapsedTime;
      }
    }
    frames.current = [];
  });
  return null;
}
function ArenaContents({
  practice,
  input,
  onHud,
  reducedMotion,
  audio,
}: {
  practice?: RenderSession;
  input: () => ControlInput;
  onHud: (state: MatchSnapshot) => void;
  reducedMotion: boolean;
  audio?: ArenaAudio;
}) {
  const group = useRef<Group>(null);
  useFrame(() => {
    if (!group.current) return;
    let age = 999,
      strength = 0;
    if (practice)
      for (let i = practice.events.length - 1; i >= 0; i--)
        if (practice.events[i].type === "contact") {
          age = practice.current.tick - practice.events[i].tick;
          strength = practice.events[i].severity ?? 0;
          break;
        }
    group.current.position.x =
      reducedMotion || age > 8
        ? 0
        : Math.sin(age * 3) * (0.001 + strength * 0.003) * (1 - age / 9);
  });
  return (
    <group ref={group}>
      <Stadium showPreview={!practice} practice={practice} />
      {practice && (
        <>
          <Simulation
            practice={practice}
            input={input}
            onHud={onHud}
            reducedMotion={reducedMotion}
            audio={audio}
          />
          <ArenaEffects practice={practice} reducedMotion={reducedMotion} />
        </>
      )}
    </group>
  );
}
export function Scene({
  mode,
  build = STARTER,
  companion,
  exploded = false,
  rotate = false,
  reducedMotion = false,
  quality = "auto",
  thumbnail = false,
  onMetrics,
  practice,
  input = () => ZERO_INPUT,
  onHud = () => {},
  onContextLost,
  audio,
  hero = false,
}: {
  practice?: RenderSession;
  input?: () => ControlInput;
  onHud?: (state: MatchSnapshot) => void;
  onContextLost?: () => void;
  audio?: ArenaAudio;
  hero?: boolean;
  mode: "arena" | "workshop";
  build?: BladeBuild;
  companion?: BladeBuild;
  exploded?: boolean;
  rotate?: boolean;
  reducedMotion?: boolean;
  quality?: "auto" | "low";
  thumbnail?: boolean;
  onMetrics: (calls: number, triangles: number) => void;
}) {
  const [lost, setLost] = useState(false);
  const [cameraView, setCameraView] = useState<CameraView>(() => {
    const v = localStorage.getItem("dime-camera");
    return v === "low" || v === "wide" ? v : "auto";
  });
  return (
    <SceneBoundary>
      {lost ? (
        <div className="webgl-error" role="alert">
          <strong>WebGL context lost</strong>
          <p>Reload the view to restore the 3D preview.</p>
          <button onClick={() => window.location.reload()}>Reload view</button>
        </div>
      ) : (
        <Suspense
          fallback={<div className="scene-loading">Loading 3D preview…</div>}
        >
          <Canvas
            shadows
            orthographic
            dpr={quality === "low" ? 1 : [1, 1.5]}
            camera={{
              position:
                mode === "arena"
                  ? [1.1, 1.8, 3.2]
                  : hero
                    ? [0.12, 0.065, 0.18]
                    : [0.1, 0.13, 0.15],
              near: 0.001,
              far: 30,
              zoom: 250,
            }}
            gl={{
              antialias: quality !== "low",
              alpha: true,
              powerPreference: "high-performance",
            }}
            fallback={
              <div className="webgl-error">
                WebGL is unavailable. Enable hardware acceleration to see the
                original 3D scene.
              </div>
            }
            onCreated={({ camera }) => {
              camera.lookAt(
                0,
                mode === "arena" ? 0 : hero ? 0.03 : thumbnail ? 0.019 : 0.043,
                0,
              );
            }}
          >
            <ContextLifecycle
              onLost={() => {
                setLost(true);
                onContextLost?.();
              }}
            />
            <CameraRig
              workshop={mode === "workshop"}
              thumbnail={thumbnail}
              hero={hero}
              exploded={exploded}
              practice={practice}
              cameraView={cameraView}
              companion={!!companion}
              reducedMotion={reducedMotion}
              onMetrics={onMetrics}
            />
            <StudioEnvironment />
            <FrameQuality practice={practice} quality={quality} />
            <ambientLight intensity={0.25} />
            <hemisphereLight args={["#d5e4eb", "#161d2a", 0.65]} />
            <directionalLight
              castShadow
              shadow-mapSize={[1024, 1024]}
              shadow-camera-left={mode === "arena" ? -1.2 : -0.12}
              shadow-camera-right={mode === "arena" ? 1.2 : 0.12}
              shadow-camera-top={mode === "arena" ? 1.2 : 0.12}
              shadow-camera-bottom={mode === "arena" ? -1.2 : -0.12}
              shadow-camera-near={0.1}
              shadow-camera-far={10}
              shadow-bias={-0.00002}
              position={[2, 4, 3]}
              intensity={2.8}
            />
            <directionalLight
              position={[-2, 1, -1]}
              intensity={0.7}
              color="#bbd7ff"
            />
            {mode === "arena" ? (
              <>
                <ArenaAtmosphere
                  id={practice?.engine.config.arenaId}
                  reducedMotion={reducedMotion}
                />
                <ArenaContents
                  practice={practice}
                  input={input}
                  onHud={onHud}
                  reducedMotion={reducedMotion}
                  audio={audio}
                />
              </>
            ) : (
              <group>
                <ShowroomSparks reducedMotion={reducedMotion} />
                <group
                  position={companion ? [-0.039, 0, 0.018] : [0, 0, 0]}
                  scale={companion ? 0.78 : 1}
                >
                  <Blade
                    build={build}
                    exploded={exploded}
                    rotate={rotate}
                    reducedMotion={reducedMotion}
                  />
                </group>
                {companion && (
                  <group position={[0.039, 0, -0.018]} scale={0.78}>
                    <Blade
                      build={companion}
                      rotate={rotate}
                      reducedMotion={reducedMotion}
                    />
                  </group>
                )}
              </group>
            )}
          </Canvas>
        </Suspense>
      )}
      {mode === "arena" && practice && (
        <button
          className="camera-toggle"
          aria-label="Camera view"
          title="Camera view"
          onClick={(e) => {
            e.currentTarget.blur();
            const next =
              cameraView === "auto"
                ? "wide"
                : cameraView === "wide"
                  ? "low"
                  : "auto";
            setCameraView(next);
            localStorage.setItem("dime-camera", next);
          }}
        >
          {cameraView.toUpperCase()}
        </button>
      )}
    </SceneBoundary>
  );
}
