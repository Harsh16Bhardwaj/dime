import {beforeAll,it,expect} from 'vitest';
import {createTactic,stepTactic} from '../src/engine/tactics';
import {createMatch3D,initPhysics3D} from '../src/engine/physics3d';
import {botInput} from '../src/engine/bots';
import {familyBuild} from '../src/domain/families';
import {CATALOGUE_VERSION} from '../src/domain/catalogue';
import {TUNING} from '../src/engine/tuning';
beforeAll(initPhysics3D);
const config={engineVersion:'3d-1' as const,seed:9,catalogueVersion:CATALOGUE_VERSION,tuningVersion:TUNING.version,builds:[familyBuild('vector'),familyBuild('razor')]};
it('dash locks a direction, enters recovery, respects cooldown and cannot repeat from a held key',()=>{
 const s=createTactic();expect(stepTactic(s,0,{x:1,z:0,dash:true},true,0,4).started).toBe(true);
 stepTactic(s,.1,{x:-1,z:0,dash:true,brace:true},true,0,4);expect(s.heading.x).toBe(1);expect(s.phase).toBe('dash');
 stepTactic(s,.2,{x:1,z:0,dash:true},true,0,4);expect(s.phase).toBe('recovery');
 expect(stepTactic(s,4,{x:1,z:0,dash:true},true,0,4).started).toBe(false);
 stepTactic(s,4.1,{x:1,z:0},true,0,4);expect(stepTactic(s,4.2,{x:1,z:0,dash:true},true,0,4).started).toBe(true);
});
it('airborne, hot, empty-spin and directionless dashes are refused',()=>{
 for(const [grip,heat,energy,x] of [[false,0,4,1],[true,85,4,1],[true,0,0,1],[true,0,4,0]] as const)expect(stepTactic(createTactic(),0,{x,z:0,dash:true},grip,heat,energy).started).toBe(false);
});
it('dash moves farther, heats up and consumes spin without consuming core reserve',()=>{
 const run=(dash:boolean)=>{const e=createMatch3D({...config,initial:[{xM:-.45,zM:0,vxMps:0,vzMps:0,tiltRad:0},{xM:.6,zM:0,vxMps:0,vzMps:0,tiltRad:0}]});try{for(let n=0;n<12;n++)e.step(1/60,{player:{x:1,z:0,discharge:false,dash}});return e.snapshot().blades[0];}finally{e.dispose();}};
 const regular=run(false),dash=run(true);expect(dash.xM).toBeGreaterThan(regular.xM);expect(dash.strain!).toBeGreaterThan(regular.strain!+10);expect(dash.spinEnergyJ).toBeLessThan(regular.spinEnergyJ);expect(dash.chargeJ).toBe(regular.chargeJ);
});
it('bracing reduces ordinary impact damage and lets the opponent retain consequences',()=>{
 const run=(brace:boolean)=>{const e=createMatch3D({...config,initial:[{xM:-.04,zM:0,vxMps:.8,vzMps:0,tiltRad:0},{xM:.04,zM:0,vxMps:-.8,vzMps:0,tiltRad:0}]});try{e.step(1/60,{player:{x:0,z:0,discharge:false,brace}});return e.snapshot().blades;}finally{e.dispose();}};
 const regular=run(false),braced=run(true);expect(braced[0].impactDamage).toBeLessThan(regular[0].impactDamage);expect(braced[0].rpm).toBeGreaterThanOrEqual(regular[0].rpm);expect(braced[1].impactDamage).toBeGreaterThan(0);
});
it('rivals expose different readable choices through the shared input API',()=>{
 const e=createMatch3D(config);try{const s=e.snapshot();s.tick=180;s.blades[0].xM=.2;s.blades[0].zM=0;s.blades[0].vxMps=-1;s.blades[1].xM=0;s.blades[1].zM=0;
  expect(botInput(s,'rival',9,'warden').brace).toBe(true);expect(botInput({...s,tick:276},'rival',9,'raider').dash).toBe(true);
  const wisp=botInput(s,'rival',9,'wisp');expect(wisp.x).toBeLessThan(0);expect(wisp.dash).toBe(false);
 }finally{e.dispose();}
});
it('same input tick stream replays dash and brace deterministically',()=>{
 const a=createMatch3D(config),b=createMatch3D(config);try{for(let tick=0;tick<90;tick++){const input={player:{x:1,z:0,discharge:false,dash:tick===0,brace:tick>50}};a.step(1/60,input);b.step(1/60,input);}expect(a.snapshot()).toEqual(b.snapshot());}finally{a.dispose();b.dispose();}
});
