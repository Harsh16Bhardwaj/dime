import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { MutableRefObject } from 'react';
import { Group, Mesh, MeshStandardMaterial, CylinderGeometry, TorusGeometry, ExtrudeGeometry, Shape, BoxGeometry, Color } from 'three';
import { assemblyShapes,componentShape, familyOf, FAMILY_COLORS } from '../domain/families';
import type { BladeBuild, Slot } from '../domain/catalogue';

const steel = '#68717b', dark = '#191f26';
function material(color:string, metalness=.65, roughness=.46) { return new MeshStandardMaterial({color,metalness,roughness}); }
function mesh(g:Mesh['geometry'],m:MeshStandardMaterial,parent:Group,y=0) {const o=new Mesh(g,m);o.position.y=y;o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
function cyl(parent:Group,r:number,h:number,m:MeshStandardMaterial,y=0,bottom=r,segments=64) { return mesh(new CylinderGeometry(r,bottom,h,segments),m,parent,y); }
function torus(parent:Group,r:number,t:number,m:MeshStandardMaterial,y:number) {const o=mesh(new TorusGeometry(r,t,8,72),m,parent,y);o.rotation.x=Math.PI/2;return o;}
function plate(points:number[][],depth:number,bevel=.0005) {
 const s=new Shape();points.forEach(([x,z],i)=>i?s.lineTo(x,z):s.moveTo(x,z));s.closePath();
 const g=new ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:bevel,bevelThickness:bevel,curveSegments:16});
 g.rotateX(-Math.PI/2);return g;
}
/** Five separable, fully modelled tiers. No image planes or borrowed mesh assets. */
export function createComponentModel(id:string,slot:Slot) {
 const f=familyOf(id),g=componentShape(id,slot),root=new Group(); root.name=id;root.userData={slot,family:f,collisionEnvelope:g};
 const [color,accent]=FAMILY_COLORS[f],paint=material(color,.58,.44),edge=material(steel,.85,.36),black=material(dark,.48,.53),ivory=material('#e0d7be',.38,.5),signal=material(accent,.35,.4);
 const r=g.radius,h=g.height;
 if(slot==='tip') {
  cyl(root,r*.65,h*.6,black,h*.15,r*.9,32);
  const rubber=material(f==='viper'?'#252331':'#24282b',.05,.86);
  cyl(root,f==='viper'?r*.65:r*.8,h*.36,rubber,-h*.3,f==='needle'?r*.18:r*(f==='viper'?1:.55));
  torus(root,r*.78,.00065,paint,-h*.28);
  for(let i=0;i<16;i++){const a=i*Math.PI/8,o=mesh(new BoxGeometry(.00065,h*.4,.0008),black,root);o.position.set(Math.sin(a)*r*.7,0,Math.cos(a)*r*.7);o.rotation.y=a;}
 } else if(slot==='hub') {
  cyl(root,r*.82,h,black,0,r*.7,32);
  for(let i=0;i<8;i++){const a=i*Math.PI/4,o=mesh(plate([[-r*.16,-r*.2],[r*.16,-r*.2],[r*.12,r*.2],[-r*.12,r*.2]],h*.74),i%2?black:paint,root,-h*.4);o.position.x=Math.sin(a)*r*.75;o.position.z=Math.cos(a)*r*.75;o.rotation.y=a;}
  torus(root,r*.8,.0007,edge,h*.36);
 } else if(slot==='disc') {
  cyl(root,r,h*.8,edge,0,r*.98,96);cyl(root,r*.88,h,black);
  torus(root,r*.965,.00045,edge,h*.41);torus(root,r*.84,.0003,edge,h*.53);
  torus(root,r*.92,.00016,material('#a4a8ac',.8,.52),h*.43);
  for(let i=0;i<(f==='gyro'?12:8);i++){const a=i*Math.PI*2/(f==='gyro'?12:8),o=mesh(plate([[-r*.09,-r*.07],[r*.09,-r*.07],[r*.055,r*.08],[-r*.055,r*.08]],.0004,.00015),i%2?paint:black,root,h*.47);o.position.x=Math.sin(a)*r*.83;o.position.z=Math.cos(a)*r*.83;o.rotation.y=a+.25;}
 } else if(slot==='ring') {
  cyl(root,r*.81,h*.66,black,-h*.12,r*.9);torus(root,r*.69,.0011,edge,h*.28);
  const count=f==='titan'?8:f==='aurora'?12:f==='wraith'?5:f==='comet'?4:f==='razor'||f==='hammer'?3:f==='vector'?4:f==='needle'?5:6;
  for(let i=0;i<count;i++) {
   const a=i*Math.PI*2/count,segment=new Group();segment.rotation.y=a;root.add(segment);
   const inner=r*(f==='vector'?.40:.48),outer=r*.96,width=r*(count===3?.42:count===4?.40:.25);
   const pts=f==='wraith'||f==='comet'||f==='razor'?[[-width,inner],[width*.2,inner],[width*1.35,outer*.9],[width*.7,outer],[-width*.8,outer*.83]]:
    [[-width*.65,inner],[width*.8,inner],[width,outer*.86],[width*.54,outer],[-width*.65,outer],[-width,outer*.81]];
   const shoulder=mesh(plate(pts,h*.55,.001),paint,segment,-h*.3);shoulder.rotation.x=f==='razor'?.04:-.045;
   // Brushed contact face and the ivory shoulder define the reference's layered armour.
   const nose=mesh(plate([[-width*.65,outer*.88],[width*.6,outer*.88],[width*.49,outer*.99],[-width*.52,outer*.99]],h*.28,.00035),f==='vector'||f==='gyro'||f==='hammer'?ivory:edge,segment,-h*.22);
   nose.rotation.x=f==='razor'?.12:0;
   if(f==='gyro'||f==='vector') mesh(plate([[-width*.8,inner],[width*.15,inner],[width*.65,outer*.88],[-width*.65,outer*.9]],h*.14,.0003),ivory,segment,h*.32);
   const inset=mesh(plate([[-width*.16,outer*.69],[width*.16,outer*.69],[width*.13,outer*.83],[-width*.13,outer*.83]],.001,.00025),signal,segment,h*.35);inset.rotation.z=.05;
   const screw=cyl(segment,.00075,.0005,edge,h*.36,undefined,12);screw.position.z=inner*1.12;
  }
 } else {
  cyl(root,r,h*.8,black);torus(root,r*.94,.0008,edge,h*.34);cyl(root,r*.82,.0012,paint,h*.44);cyl(root,r*.71,.0008,black,h*.58);
  torus(root,r*.77,.00025,signal,h*.65);
  const emblem=new Group();root.add(emblem);emblem.position.y=h*.67;emblem.name='Core emblem';
  const blades=f==='vector'?4:f==='viper'?6:f==='hammer'?3:f==='bulwark'?5:3;
  for(let i=0;i<blades;i++){const o=mesh(plate([[0,-r*.08],[r*.14,r*.22],[0,r*.57],[-r*.13,r*.24]],.00025,.00005),signal,emblem);o.rotation.y=i*Math.PI*2/blades+(f==='razor'?.5:0);}
  torus(root,r*.4,.0002,signal,h*.7);
  for(let i=0;i<6;i++){const a=i*Math.PI/3,o=cyl(root,.0006,.0004,edge,h*.52,undefined,12);o.position.x=Math.sin(a)*r*.88;o.position.z=Math.cos(a)*r*.88;}
 }
 root.updateMatrixWorld(true);
 const buckets=new Map<string,{m:MeshStandardMaterial;g:Mesh['geometry'][]}>();
 root.traverse(o=>{if(o instanceof Mesh){const m=o.material as MeshStandardMaterial,k=m.color.getHexString()+':'+m.metalness+':'+m.roughness;let b=buckets.get(k);if(!b){b={m,g:[]};buckets.set(k,b);}b.g.push((o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrixWorld));o.geometry.dispose();}});
 root.clear();for(const b of buckets.values()){const merged=mergeGeometries(b.g);if(!merged)throw Error("Incompatible model geometry");mesh(merged,b.m,root);b.g.forEach(g=>g.dispose());}
 return root;
}
export function createBladeModel(build:BladeBuild) {
 const root=new Group();root.name='DIME '+familyOf(build.ring.definitionId).toUpperCase();
 const shapes=assemblyShapes(build);for(const slot of ['tip','disc','hub','ring','core'] as Slot[]){const id=build[slot].definitionId,o=createComponentModel(id,slot);o.position.y=shapes[slot].y;o.userData.collisionEnvelope=shapes[slot];o.userData.homeY=o.position.y;root.add(o);}
 return root;
}
export function disposeModel(root:Group) {root.traverse(o=>{if(o instanceof Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});}
export function Blade({build,exploded=false,rotate=false,reducedMotion=false,burstProgress,dischargeOn}:{build:BladeBuild;exploded?:boolean;rotate?:boolean;reducedMotion?:boolean;burstProgress?:MutableRefObject<number>;dischargeOn?:MutableRefObject<boolean>}) {
 const key=Object.values(build).map(p=>p.definitionId).join('|');
 const model=useMemo(()=>createBladeModel(build),[key]),separation=useRef(0);
 useEffect(()=>()=>disposeModel(model),[model]);
 useFrame((_,dt)=>{
  if(rotate&&!reducedMotion&&!document.hidden)model.rotation.y+=Math.min(dt,.05)*.65;
  separation.current+=((exploded?1:0)-separation.current)*Math.min(1,dt*9);
  model.children.forEach((o,i)=>{const b=reducedMotion?0:burstProgress?.current??0;o.position.set(Math.cos(i*2.4)*b*.05,o.userData.homeY+i*.012*separation.current+Math.sin(b*Math.PI)*.04,Math.sin(i*2.4)*b*.05);o.rotation.z=b*(i%2?.8:-.8);});
  const core=model.children[4];core.traverse(o=>{if(o instanceof Mesh){const m=o.material as MeshStandardMaterial;m.emissive=new Color(FAMILY_COLORS[familyOf(build.core.definitionId)][1]);m.emissiveIntensity=dischargeOn?.current ? .16 : 0;}});
 });
 return <primitive object={model}/>;
}
