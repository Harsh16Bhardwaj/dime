import type {ArenaId} from "./arenas";
import {hazardAvoidance} from "./stadiums";
import type { ControlInput, MatchSnapshot } from "./contracts";
import { createRandom } from "./random";
import { normalizeInput } from "./input";
/** Same steering input API as the player. No direct state mutation or bonus energy. */
export function botInput(
  state: MatchSnapshot,
  id: string,
  seed: number,
  style?: "raider"|"warden"|"wisp",
  arenaId?:ArenaId,
): ControlInput {
  const me = state.blades.find((b) => b.id === id),
    other = state.blades.find((b) => b.id !== id && b.active);
  if (!me?.active || !other) return normalizeInput(0, 0);
  if(style&&me.pose){
   const dx=other.xM-me.xM,dz=other.zM-me.zM,distance=Math.hypot(dx,dz),time=state.tick/60;
   const attackWindow=Math.floor(time/2)%3===0,hot=(me.strain??0)>68;
   const incoming=(other.vxMps*dx+other.vzMps*dz)<-.1;
   const angle=Math.atan2(me.zM,me.xM)+.65;
   let tx=Math.cos(angle)*.4,tz=Math.sin(angle)*.4;
   if(style==='raider'&&!hot||style==='warden'&&attackWindow&&!hot){tx=other.xM+other.vxMps*.16;tz=other.zM+other.vzMps*.16;}
   if(style==='wisp'&&distance<.24){tx=me.xM-dx;tz=me.zM-dz;}
   const edge=Math.max(0,(Math.hypot(me.xM,me.zM)-.67)*8);
   const avoid=hazardAvoidance(arenaId,me.xM,me.zM,state.tick,seed),escaping=Math.hypot(avoid.x,avoid.z)>.1;
   const steering=hot&&!escaping?normalizeInput(0,0):normalizeInput((tx-me.xM)*3-me.vxMps*.5-me.xM*edge+avoid.x,(tz-me.zM)*3-me.vzMps*.5-me.zM*edge+avoid.z);
   return {...steering,brace:!escaping&&style==='warden'&&distance<.24&&incoming&&!hot,
    dash:!escaping&&style==='raider'&&!hot&&distance>.16&&distance<.42&&state.tick%180<2,
    discharge:!hot&&(me.dischargeReady??0)>=.999&&state.tick%120<2&&(distance<.24||style==='wisp'&&me.rpm<4000)};
  }
  const random = createRandom(
    (seed + Math.floor(state.tick / 45) * 101 + id.length * 17) >>> 0,
  );
  // Committed movement windows: orbit, coast, intercept, recover. No homing every tick.
  const phase = Math.floor(state.tick / 150) % 4;
  const orbit = Math.atan2(me.zM, me.xM) + (id.length % 2 ? 0.85 : -0.85);
  const radius = 0.32 + random() * 0.22;


  const attack=me.pose!==undefined ? phase===0||phase===2 : phase===2;
  const tx = attack ? other.xM + other.vxMps*.18 : Math.cos(orbit) * radius;
  const tz = attack ? other.zM + other.vzMps*.18 : Math.sin(orbit) * radius;
  const edge = Math.max(0, (Math.hypot(me.xM, me.zM) - 0.68) * 7);
  const steering = phase === 1 && edge === 0 ? normalizeInput(0, 0) : normalizeInput(
    (tx - me.xM) * 2 - me.vxMps * 0.38 - me.xM * edge,
    (tz - me.zM) * 2 - me.vzMps * 0.38 - me.zM * edge);
  const nearby=Math.hypot(me.xM-other.xM,me.zM-other.zM)<.18;
  return { ...steering, discharge: (me.dischargeActive || me.dischargeReady >= 0.999) && me.heatC < 80 && me.chargeJ > 0 && (me.dischargeActive || me.rpm < 5600 || nearby) };
}
