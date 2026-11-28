export const ARENAS=[
 {id:'classic',name:'IRON BOWL',color:'#65b9b3'},
 {id:'honeycomb',name:'HONEYCOMB',color:'#dda43e'},
 {id:'rotor',name:'TURBINE',color:'#6c9ce4'},
 {id:'crucible',name:'CRUCIBLE',color:'#de6954'},
 {id:'foundry',name:'GRINDER BOX',color:'#dc9255'},
 {id:'blast',name:'BLAST PIT',color:'#e9c448'},
 {id:'foosball',name:'FOOSBALL',color:'#67c897'},
 {id:'crossfire',name:'CROSSFIRE',color:'#ac83d9'},
] as const;
export type ArenaId=typeof ARENAS[number]['id'];
export const arenaById=(id?:ArenaId)=>ARENAS.find(a=>a.id===id)??ARENAS[0];
export const ROTOR_RADIUS=.43,ROTOR_SPEED=.65;
export function surfaceVelocity(id:ArenaId|undefined,x:number,z:number){
 return id==='rotor'&&Math.hypot(x,z)<ROTOR_RADIUS?{x:ROTOR_SPEED*z,z:-ROTOR_SPEED*x}:{x:0,z:0};
}
export function honeyPads(){return Array.from({length:6},(_,i)=>{const a=i*Math.PI/3;return{x:Math.cos(a)*.39,z:Math.sin(a)*.39};});}
