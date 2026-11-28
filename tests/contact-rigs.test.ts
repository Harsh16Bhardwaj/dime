import {beforeAll,it,expect} from 'vitest';
import {writeFileSync} from 'node:fs';
import {createMatch3D,initPhysics3D} from '../src/engine/physics3d';
import {familyBuild} from '../src/domain/families';
import {CATALOGUE_VERSION} from '../src/domain/catalogue';
import {TUNING} from '../src/engine/tuning';
import {botInput} from '../src/engine/bots';
beforeAll(initPhysics3D);
it('records real contact tiers across height and bank fixtures',()=>{
 const cases=[['bulwark','razor',0,0,.04],['razor','needle',0,.008,.024],['razor','gyro',0,0,.04],['razor','viper',1.25,.008,.023],['hammer','bulwark',.6,0,.035]] as const;
 const result=cases.flatMap(c=>[[...c,0] as const,[...c,undefined] as const]).map(([a,b,tilt,y,x,ay])=>{
  const e=createMatch3D({engineVersion:'3d-1',seed:23,catalogueVersion:CATALOGUE_VERSION,tuningVersion:TUNING.version,builds:[familyBuild(a),familyBuild(b)],initial:[{...(ay===undefined?{}:{yM:ay}),xM:-x,zM:0,vxMps:.8,vzMps:0,tiltRad:0},{xM:x,zM:0,vxMps:-.8,vzMps:0,tiltRad:tilt,yM:y}]});
  try{for(let i=0;i<18;i++)e.step(1/60,{});return{a,b,tilt,y,events:e.drainEvents().filter(e=>e.type==='contact'),final:e.snapshot().blades.map(b=>({rpm:b.rpm,integrity:b.integrity,tilt:b.pose?.tilt}))};}finally{e.dispose();}
 });
 writeFileSync('docs/measurements/3d-contact-rigs.json',JSON.stringify(result,null,2));
 const slots=new Set(result.flatMap(r=>r.events.flatMap(e=>[e.ownSlot,e.otherSlot])));console.log('observed contact tiers',Array.from(slots));
 expect(slots.has('ring')).toBe(true);expect(slots.has('hub')).toBe(true);expect(slots.has('disc')).toBe(true);expect(slots.has('tip')).toBe(true);
},30000);
it('runs four bodies, control, finite powers and heat without nonfinite state',()=>{
 const e=createMatch3D({engineVersion:'3d-1',seed:85,catalogueVersion:CATALOGUE_VERSION,tuningVersion:TUNING.version,builds:['vector','bulwark','razor','gyro'].map(familyBuild),durationSeconds:12});
 let maxHeat=0;const start=performance.now();try{for(let i=0;i<720;i++){const s=e.snapshot();e.step(1/60,Object.fromEntries(s.blades.map(b=>[b.id,botInput(s,b.id,85)])));maxHeat=Math.max(maxHeat,...e.snapshot().blades.map(b=>b.strain??0));if(e.snapshot().result)break;}
 const snapshot=e.snapshot(),events=e.drainEvents();writeFileSync('docs/measurements/3d-four-top-rig.json',JSON.stringify({elapsedMs:performance.now()-start,maxHeat,snapshot,contacts:events.filter(e=>e.type==='contact').length},null,2));
 expect(snapshot.blades.every(b=>Number.isFinite(b.rpm)&&b.rpm<20000&&b.integrity>=0&&(b.strain??0)<=100)).toBe(true);expect(events.some(e=>e.type==='contact')).toBe(true);
 }finally{e.dispose();}
},30000);
