import {useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Points} from 'three';
export function ShowroomSparks({reducedMotion}:{reducedMotion:boolean}){
 const ref=useRef<Points>(null),positions=useMemo(()=>new Float32Array(Array.from({length:64},(_,i)=>{const a=i*2.399,r=.045+(i%8)*.005;return[Math.cos(a)*r,.005+(i%13)*.005,Math.sin(a)*r];}).flat()),[]);
 useFrame((_,dt)=>{if(ref.current&&!reducedMotion&&!document.hidden)ref.current.rotation.y+=dt*.13;});
 return <points ref={ref}><bufferGeometry><bufferAttribute attach="attributes-position" args={[positions,3]}/></bufferGeometry><pointsMaterial color="#f5c47b" size={.0007} transparent opacity={.65} depthWrite={false}/></points>;
}
