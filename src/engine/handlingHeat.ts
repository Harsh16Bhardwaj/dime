/** Game heat points, not material temperature. Rate-based: independent of render FPS. */
export function handlingHeat(vx:number,vz:number,x:number,z:number,oldX:number,oldZ:number,dt:number,grounded:boolean) {
 if(!grounded)return 0;
 const speed=Math.hypot(vx,vz),input=Math.hypot(x,z);
 if(input<.1)return 0;
 const opposed=speed>.12?Math.max(0,-(vx*x+vz*z)/(speed*input)):0;
 const change=Math.min(2,Math.hypot(x-oldX,z-oldZ));
 const acceleration=(3.5+Math.min(1.5,speed)*2.5)*input;
 return acceleration*dt+opposed*speed*7*dt+change*Math.min(1,speed)*2.5;
}
export function impactHeat(approach:number,impulse:number,tipHit:boolean) {
 return Math.min(22,3+Math.max(0,approach)*3+Math.max(0,impulse)*15+(tipHit?8:0));
}
