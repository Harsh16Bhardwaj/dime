export const TACTICS={dashSeconds:.18,recoverySeconds:.45,cooldownSeconds:3,heat:16,spinCostJ:.24,forceN:.34,braceMovement:.25,braceKnockback:.55,braceDamage:.8} as const;
export interface TacticState {phase:'ready'|'dash'|'recovery'|'brace';until:number;readyAt:number;heading:{x:number;z:number};held:boolean;}
export function createTactic():TacticState{return {phase:'ready',until:0,readyAt:0,heading:{x:0,z:0},held:false};}
export function stepTactic(s:TacticState,t:number,input:{x:number;z:number;dash?:boolean;brace?:boolean},grip:boolean,heat:number,energy:number){
 if((s.phase==='dash'||s.phase==='recovery')&&t>=s.until){if(s.phase==='dash'){s.phase='recovery';s.until=t+TACTICS.recoverySeconds;}else s.phase='ready';}
 if(s.phase==='brace')s.phase='ready';
 const pressed=!!input.dash&&!s.held;s.held=!!input.dash;
 let started=false;
 if(s.phase==='ready'&&grip&&heat<80){
  const length=Math.hypot(input.x,input.z);
  if(pressed&&!input.brace&&length>.2&&t>=s.readyAt&&energy>=TACTICS.spinCostJ){s.phase='dash';s.heading={x:input.x/length,z:input.z/length};s.until=t+TACTICS.dashSeconds;s.readyAt=t+TACTICS.cooldownSeconds;started=true;}
  else if(input.brace)s.phase='brace';
 }
 if(!grip&&s.phase==='dash'){s.phase='recovery';s.until=t+TACTICS.recoverySeconds;}
 return {started,phase:s.phase};
}
