import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, Matrix4, Vector3, Quaternion } from "three";
import type { InstancedMesh } from "three";
import type { RenderSession } from "../engine/session";
import { bowlHeight } from "../engine/tuning";
const LIMIT = 48;
const matrix = new Matrix4(), rotation = new Quaternion(), position = new Vector3(), size = new Vector3();
interface Puff { y: number; x: number; z: number; age: number; angle: number; speed: number; color: Color }
/** Bounded shared instanced dust geometry. Presentation consumes events; never changes physics. */
export function ArenaEffects({ practice, reducedMotion }: { practice: RenderSession; reducedMotion: boolean }) {
  const mesh = useRef<InstancedMesh>(null), pool = useRef<Puff[]>([]), seen = useRef(new Set<string>()), owner = useRef(practice);
  useFrame((_, dt) => {
    if (owner.current !== practice) { seen.current.clear(); pool.current = []; owner.current = practice; }
    if (!mesh.current) return;
    if (reducedMotion) { mesh.current.count = 0; return; }
    for (const e of practice.events) if (!seen.current.has(e.id)) {
      seen.current.add(e.id);
      if (e.type !== "contact" && e.type !== "eliminated" && e.type!=="hazard") continue;
      const a = practice.current.blades.find(b => b.id === e.participantId), b = practice.current.blades.find(b => b.id === e.otherId);
      if (!a&&!e.point) continue;
      const heavy=(e.severity??0)>.5,tip=e.ownSlot==='tip'||e.otherSlot==='tip';
      const count = e.type === "contact" ? heavy||tip?12:4 : 10;
      for (let i = 0; i < count; i++) pool.current.push({ y: e.point?.y ?? .015, x: e.point?.x ?? (b ? ((a?.xM??b.xM) + b.xM) / 2 : a?.xM??0),
        z: e.point?.z ?? (b ? ((a?.zM??b.zM) + b.zM) / 2 : a?.zM??0), age: 0, angle: Math.atan2(e.normal?.z??0,e.normal?.x??1)+(i%2?Math.PI:0)+(i/count-.5)*1.1,
        speed: (heavy?.2:.08) + (i % 3) * .08, color: new Color(e.ownSlot === "tip" || e.otherSlot === "tip" ? "#9b69ca" : e.type === "contact" ? "#ffbd61" : "#edb474") });
      pool.current = pool.current.slice(-LIMIT);
    }
    if (!practice.paused) pool.current.forEach(p => { p.age += Math.min(dt, 0.05); });
    pool.current = pool.current.filter(p => p.age < 0.42);
    mesh.current.count = pool.current.length;
    pool.current.forEach((p, i) => {
      const scale = 0.004 * (1 - p.age / 0.42);
      const x = p.x + Math.cos(p.angle) * p.speed * p.age, z = p.z + Math.sin(p.angle) * p.speed * p.age;
      position.set(x, Math.max(p.y,bowlHeight(Math.hypot(x, z))+.005) + Math.sin(p.age / 0.42 * Math.PI) * 0.018, z);
      size.setScalar(scale); matrix.compose(position, rotation, size); mesh.current!.setMatrixAt(i, matrix); mesh.current!.setColorAt(i, p.color);
    });
    mesh.current.instanceMatrix.needsUpdate = true; if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[undefined, undefined, LIMIT]} frustumCulled={false}><octahedronGeometry args={[1, 0]} /><meshBasicMaterial color="white" /></instancedMesh>;
}
