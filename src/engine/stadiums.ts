import type {ArenaId} from './arenas';
import {bowlHeight} from './tuning';
export type Point={x:number;z:number};
export function outline(id?:ArenaId):Point[]|undefined{
 if(id==='foundry'||id==='foosball')return [{x:-.88,z:-.6},{x:.88,z:-.6},{x:.88,z:.6},{x:-.88,z:.6}];
 if(id==='crossfire')return [{x:0,z:-.82},{x:.9,z:0},{x:0,z:.82},{x:-.9,z:0}];
 if(id==='blast')return Array.from({length:8},(_,i)=>({x:.88*Math.cos(i*Math.PI/4+Math.PI/8),z:.88*Math.sin(i*Math.PI/4+Math.PI/8)}));
}
export function wallSegments(id?:ArenaId){const p=outline(id);if(!p)return[];return p.flatMap((a,i)=>{
 const b=p[(i+1)%p.length],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz),count=8;
 return Array.from({length:count},(_,j)=>{const f=(j+.5)/count;return {x:a.x+dx*f,z:a.z+dz*f,angle:-Math.atan2(dz,dx),half:length/count/2+.001};}).filter(s=>!(id==='foosball'&&Math.abs(s.x)>.87&&Math.abs(s.z)<.18));
});}
export function inBounds(id:ArenaId|undefined,x:number,z:number,margin=.09){const p=outline(id);if(!p)return Math.hypot(x,z)<=1.01;return p.every((a,i)=>{const b=p[(i+1)%p.length],dx=b.x-a.x,dz=b.z-a.z;return (dx*(z-a.z)-dz*(x-a.x))/Math.hypot(dx,dz)>=-margin;});}
export function stadiumFloor(id?:ArenaId){const p=outline(id);if(!p)return;const vertices:number[]=[0,0,0],indices:number[]=[],edgePoints:Point[]=[];
 for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];for(let n=0;n<8;n++)edgePoints.push({x:a.x+(b.x-a.x)*n/8,z:a.z+(b.z-a.z)*n/8});}
 const count=edgePoints.length;
 for(let ring=1;ring<=8;ring++)for(const p of edgePoints){const x=p.x*ring/8,z=p.z*ring/8;vertices.push(x,bowlHeight(Math.hypot(x,z)),z);}
 for(let i=0;i<count;i++)indices.push(0,1+(i+1)%count,1+i);
 for(let r=0;r<7;r++)for(let i=0;i<count;i++){const a=1+r*count+i,b=1+r*count+(i+1)%count,c=a+count,d=b+count;indices.push(a,b,c,b,d,c);}
 return {vertices:new Float32Array(vertices),indices:new Uint32Array(indices)};
}
export const GRINDERS=[{x:-.46,z:-.22},{x:.46,z:.22}];
export const BUMPERS=[{x:0,z:-.39},{x:0,z:.39},{x:-.42,z:0},{x:.42,z:0}];
export const BOMB_RADIUS=.28;
export function bombAt(tick:number,seed:number){const cycle=Math.floor(tick/420),phase=tick%420,spots=[{x:0,z:0},{x:-.35,z:.22},{x:.35,z:-.22}];return {...spots[((seed>>>0)+cycle)%spots.length],cycle,warning:phase>=240&&phase<360,blast:phase>=360&&phase<378,progress:Math.max(0,Math.min(1,(phase-240)/120))};}
export function rodPose(index:number,time:number){return {x:(index-1)*.4+Math.sin(time*1.1+index*2)*.075,angle:Math.sin(time*1.7+index*1.8)*.85};}
export function hazardAvoidance(id:ArenaId|undefined,x:number,z:number,tick:number,seed:number){
 const threats:{x:number;z:number;radius:number}[]=id==='foundry'?GRINDERS.map(p=>({...p,radius:.23})):[];
 if(id==='blast'){const b=bombAt(tick,seed);if(b.warning)threats.push({...b,radius:BOMB_RADIUS+.12});}
 let fx=0,fz=0;for(const p of threats){const dx=x-p.x,dz=z-p.z,r=Math.hypot(dx,dz);if(r<p.radius){const strength=(1-r/p.radius)*3;fx+=(r>.001?dx/r:1)*strength;fz+=(r>.001?dz/r:0)*strength;}}
 return {x:fx,z:fz};
}
