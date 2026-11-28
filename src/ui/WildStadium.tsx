import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {BufferGeometry,BufferAttribute} from 'three';
import type {Group,Mesh,MeshBasicMaterial} from 'three';
import type {RenderSession} from '../engine/session';
import {outline,stadiumFloor,wallSegments,GRINDERS,BUMPERS,bombAt,BOMB_RADIUS,rodPose} from '../engine/stadiums';
import {arenaById} from '../engine/arenas';
import type {ArenaId} from '../engine/arenas';
import {bowlHeight} from '../engine/tuning';
export function WildStadium({id,practice}:{id:ArenaId;practice?:RenderSession}){
 const data=useMemo(()=>stadiumFloor(id)!,[id]),geometry=useMemo(()=>{const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(data.vertices,3));g.setIndex(new BufferAttribute(data.indices,1));g.computeVertexNormals();return g;},[data]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);
 const movers=useRef<(Group|null)[]>([]),warning=useRef<Group>(null),blast=useRef<Mesh>(null),lamp=useRef<Mesh>(null),color=arenaById(id).color;
 useFrame(({clock})=>{const time=practice?practice.current.tick/60:clock.elapsedTime;
  movers.current.forEach((g,i)=>{if(!g)return;if(id==='foundry')g.rotation.y=time*2.2*(i?1:-1);else{const p=rodPose(i,time);g.position.x=p.x;g.rotation.z=p.angle;}});
  if(id==='blast'&&warning.current){const b=bombAt(practice?.current.tick??Math.floor(time*60),practice?.engine.config.seed??42);warning.current.position.set(b.x,bowlHeight(Math.hypot(b.x,b.z))+.004,b.z);warning.current.visible=b.warning||b.blast;
   for(const object of warning.current.children){const mesh=object as Mesh;if(!mesh.userData.decal)continue;const vertices=mesh.geometry.getAttribute('position');for(let i=0;i<vertices.count;i++){const x=b.x+vertices.getX(i),z=b.z-vertices.getY(i);vertices.setZ(i,bowlHeight(Math.hypot(x,z))-bowlHeight(Math.hypot(b.x,b.z)));}vertices.needsUpdate=true;}
   if(blast.current){blast.current.visible=b.blast;blast.current.scale.setScalar(b.blast?1+(Math.max(0,(practice?.current.tick??Math.floor(time*60))%420-360)/18)*.3:1);}
   if(lamp.current)(lamp.current.material as MeshBasicMaterial).opacity=b.blast?1:.4+.5*b.progress;
  }
 });
 const p=outline(id)!;
 return <group>
  <mesh geometry={geometry} receiveShadow><meshStandardMaterial color={id==='foosball'?'#153d36':'#17252d'} metalness={.35} roughness={.65}/></mesh>
  {wallSegments(id).map((s,i)=><group key={i} position={[s.x,bowlHeight(Math.hypot(s.x,s.z))+.027,s.z]} rotation={[0,s.angle,0]}><mesh castShadow><boxGeometry args={[s.half*2,.05,.035]}/><meshStandardMaterial color="#405059" metalness={.7} roughness={.4}/></mesh><mesh position={[0,.027,0]}><boxGeometry args={[s.half*1.7,.002,.02]}/><meshBasicMaterial color={color}/></mesh></group>)}
  {p.map((v,i)=><mesh key={i} position={[v.x,bowlHeight(Math.hypot(v.x,v.z))-.018,v.z]}><cylinderGeometry args={[.038,.04,.08,6]}/><meshStandardMaterial color="#26383e" metalness={.7}/></mesh>)}
  {id==='foundry'&&GRINDERS.map((p,i)=><group key={i} position={[p.x,bowlHeight(Math.hypot(p.x,p.z))+.022,p.z]}><mesh><cylinderGeometry args={[.075,.075,.044,24]}/><meshStandardMaterial color="#79533a" metalness={.8} roughness={.4}/></mesh><group ref={g=>{movers.current[i]=g;}}>{[0,Math.PI/2].map(a=><mesh key={a} rotation={[0,a,0]}><boxGeometry args={[.23,.036,.04]}/><meshStandardMaterial color="#c3bca5" metalness={.85} roughness={.35}/></mesh>)}</group><mesh position={[0,.024,0]}><cylinderGeometry args={[.034,.034,.004,12]}/><meshBasicMaterial color={color}/></mesh></group>)}
  {id==='foosball'&&Array.from({length:3},(_,i)=><group key={i} ref={g=>{movers.current[i]=g;}} position={[(i-1)*.4,.09,0]}><mesh rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.007,.007,1.35,12]}/><meshStandardMaterial color="#b2b8b0" metalness={.9} roughness={.3}/></mesh>{[-.34,0,.34].map(z=><group key={z} position={[0,-.038,z]}><mesh castShadow><boxGeometry args={[.05,.068,.09]}/><meshStandardMaterial color={i%2?'#c36c48':'#55a48d'} metalness={.45} roughness={.4}/></mesh><mesh position={[.026,0,0]} rotation={[0,Math.PI/2,0]}><circleGeometry args={[.012,12]}/><meshBasicMaterial color="#ead7a9"/></mesh></group>)}</group>)}
  {id==='foosball'&&Array.from({length:16},(_,i)=>{const z=-.55+i*.073;return <mesh key={i} position={[0,bowlHeight(Math.abs(z))+.002,z]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[.004,.075]}/><meshBasicMaterial color="#a8d4bc" transparent opacity={.6}/></mesh>;})}
  {id==='foosball'&&<mesh rotation={[-Math.PI/2,0,0]} position={[0,bowlHeight(.18)+.002,0]}><ringGeometry args={[.178,.182,48]}/><meshBasicMaterial color="#9fc6b5" transparent opacity={.5}/></mesh>}
  {id==='foosball'&&[-1,1].map(side=><mesh key={side} position={[side*.95,bowlHeight(.9)+.002,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[.16,.35]}/><meshBasicMaterial color={side>0?'#bb7656':'#63b6ac'} transparent opacity={.6}/></mesh>)}
  {id==='crossfire'&&BUMPERS.map((p,i)=><group key={i} position={[p.x,bowlHeight(Math.hypot(p.x,p.z))+.025,p.z]}><mesh castShadow><cylinderGeometry args={[.065,.065,.05,12]}/><meshStandardMaterial color="#384252" metalness={.75} roughness={.4}/></mesh><mesh position={[0,.026,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.04,.06,24]}/><meshBasicMaterial color={color}/></mesh></group>)}
  {id==='blast'&&<group ref={warning}><mesh userData={{decal:true}} ref={lamp} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[BOMB_RADIUS,48]}/><meshBasicMaterial color="#ff683d" transparent opacity={.5} depthWrite={false}/></mesh><mesh userData={{decal:true}} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[BOMB_RADIUS-.006,BOMB_RADIUS,48]}/><meshBasicMaterial color="#ffcc57"/></mesh><mesh userData={{decal:true}} ref={blast} rotation={[-Math.PI/2,0,0]} position={[0,.005,0]}><ringGeometry args={[BOMB_RADIUS-.035,BOMB_RADIUS,48]}/><meshBasicMaterial color="#fff1b0" transparent opacity={.9}/></mesh><mesh position={[0,.016,0]}><sphereGeometry args={[.024,16,12]}/><meshStandardMaterial color="#283038" metalness={.8} roughness={.35}/></mesh><mesh position={[0,.047,0]}><sphereGeometry args={[.006,8,8]}/><meshBasicMaterial color="#ffe38f"/></mesh></group>}
  {[-.35,0,.35].map(v=><mesh key={v} position={[v,bowlHeight(Math.abs(v))+.002,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.06,.062,6]}/><meshBasicMaterial color={color} transparent opacity={.4}/></mesh>)}
 </group>;
}
