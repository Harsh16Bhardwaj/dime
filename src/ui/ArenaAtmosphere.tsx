import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Group, MeshBasicMaterial } from "three";
import { arenaById } from "../engine/arenas";
import type { ArenaId } from "../engine/arenas";
export function ArenaAtmosphere({
  id,
  reducedMotion,
}: {
  id?: ArenaId;
  reducedMotion: boolean;
}) {
  const lights = useRef<Group>(null),
    color = arenaById(id).color;
  const seams = useMemo(() => {
    const vertices: number[] = [];
    for (let i = -12; i <= 12; i++) {
      const x = i * 0.14;
      vertices.push(
        x,
        -0.118,
        -1.8,
        x,
        -0.118,
        1.8,
        -1.8,
        -0.118,
        x,
        1.8,
        -0.118,
        x,
      );
    }
    return new Float32Array(vertices);
  }, []);
  useFrame(({ clock }) => {
    if (lights.current)
      lights.current.children.forEach((child, i) => {
        const material = (child as unknown as { material: MeshBasicMaterial })
          .material;
        if (material)
          material.opacity = reducedMotion
            ? 0.5
            : 0.25 + 0.25 * (1 + Math.sin(clock.elapsedTime * 1.6 + i * 0.7));
      });
  });
  return (
    <group>
      <mesh
        receiveShadow
        position={[0, -0.125, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[3.8, 3.8]} />
        <meshStandardMaterial
          color="#08131d"
          metalness={0.45}
          roughness={0.85}
        />
      </mesh>
      <lineSegments>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[seams, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#193642" transparent opacity={0.32} />
      </lineSegments>
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4,
          x = Math.sin(a) * 1.16,
          z = Math.cos(a) * 1.16;
        return (
          <group key={i} position={[x, -0.07, z]} rotation={[0, a, 0]}>
            <mesh>
              <boxGeometry args={[0.16, 0.12, 0.09]} />
              <meshStandardMaterial
                color="#1c2c36"
                metalness={0.65}
                roughness={0.62}
              />
            </mesh>
            <mesh position={[0, 0.067, 0]}>
              <boxGeometry args={[0.18, 0.016, 0.11]} />
              <meshStandardMaterial
                color="#788c8b"
                metalness={0.5}
                roughness={0.7}
              />
            </mesh>
            <mesh position={[0, 0.079, 0]}>
              <boxGeometry args={[0.12, 0.005, 0.025]} />
              <meshBasicMaterial color={color} />
            </mesh>
            {[-0.055, 0, 0.055].map((x) => (
              <mesh key={x} position={[x, 0, 0.047]}>
                <boxGeometry args={[0.025, 0.05, 0.004]} />
                <meshStandardMaterial color="#0a151e" />
              </mesh>
            ))}
          </group>
        );
      })}
      <group ref={lights}>
        {Array.from({ length: 24 }, (_, i) => {
          const a = (i * Math.PI) / 12;
          return (
            <mesh
              key={i}
              position={[Math.sin(a) * 1.37, -0.1, Math.cos(a) * 1.37]}
              rotation={[-Math.PI / 2, 0, -a]}
            >
              <planeGeometry args={[0.025, 0.1]} />
              <meshBasicMaterial
                color={i % 3 ? color : "#e5b860"}
                transparent
                opacity={0.5}
              />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}
