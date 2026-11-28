import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group} from 'three';
import type {RenderSession} from '../engine/session';
import {arenaById,honeyPads,ROTOR_SPEED} from '../engine/arenas';
import type {ArenaId} from '../engine/arenas';
import {bowlHeight} from '../engine/tuning';
export function ArenaDetails({id,practice}:{id?:ArenaId;practice?:RenderSession}){
 const rotor=useRef<Group>(null),color=arenaById(id).color;
 useFrame(({clock})=>{if(rotor.current)rotor.current.rotation.y=(practice?practice.current.tick/60:clock.elapsedTime)*ROTOR_SPEED;});
 return <group>
  {Array.from({length:16},(_,i)=>{const a=i*Math.PI/8;return <group key={i} rotation={[0,a,0]}><mesh position={[0,.055,.955]}><boxGeometry args={[.032,.025,.035]}/><meshStandardMaterial color="#26363c" metalness={.7} roughness={.4}/></mesh><mesh position={[0,.07,.953]}><boxGeometry args={[.018,.002,.02]}/><meshStandardMaterial color={color} emissive={color} emissiveIntensity={.5}/></mesh></group>;})}
  {id==='honeycomb'&&honeyPads().map((p,i)=><group key={i} position={[p.x,bowlHeight(.39)+.001,p.z]}><mesh><cylinderGeometry args={[.065,.065,.006,6]}/><meshStandardMaterial color="#675235" metalness={.55} roughness={.5}/></mesh><mesh position={[0,.0032,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.056,.059,6]}/><meshBasicMaterial color={color}/></mesh></group>)}
  {id==='honeycomb'&&Array.from({length:24},(_,i)=>{const a=i*Math.PI/12,r=i%2?.65:.74;return <mesh key={i} position={[Math.cos(a)*r,bowlHeight(r)+.002,Math.sin(a)*r]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.027,.029,6]}/><meshBasicMaterial color="#8a7047"/></mesh>;})}
  {id==='rotor'&&<group ref={rotor}>
   {[.15,.28,.425].map(r=><mesh key={r} rotation={[-Math.PI/2,0,0]} position={[0,bowlHeight(r)+.002,0]}><ringGeometry args={[r-.003,r,96]}/><meshBasicMaterial color={color}/></mesh>)}
   {Array.from({length:12},(_,i)=>{const a=i*Math.PI/6,r=.32;return <group key={i} rotation={[0,a,0]}><mesh position={[0,bowlHeight(r)+.002,r]} rotation={[-Math.PI/2,0,.35]}><planeGeometry args={[.018,.065]}/><meshStandardMaterial color={i%2?'#344f72':color} metalness={.4} roughness={.6}/></mesh></group>;})}
  </group>}
  {id==='crucible'&&Array.from({length:4},(_,i)=>{const a=i*Math.PI/2;return <mesh key={i} position={[Math.cos(a)*.55,bowlHeight(.55)+.006,Math.sin(a)*.55]} rotation={[0,-a,0]}><boxGeometry args={[.18,.016,.08]}/><meshStandardMaterial color="#754238" metalness={.6} roughness={.5}/></mesh>;})}
  {id==='crucible'&&[.19,.38,.62,.78].map((r,i)=><mesh key={r} rotation={[-Math.PI/2,0,0]} position={[0,bowlHeight(r)+.002,0]}><ringGeometry args={[r-.004,r,80]}/><meshBasicMaterial color={i%2?'#6b3832':color}/></mesh>)}
  {Array.from({length:8},(_,i)=>{const a=i*Math.PI/4,r=.8;return <mesh key={i} position={[Math.cos(a)*r,bowlHeight(r)+.003,Math.sin(a)*r]} rotation={[-Math.PI/2,0,-a]}><planeGeometry args={[.045,.008]}/><meshBasicMaterial color={color}/></mesh>;})}
 </group>;
}
