import { beforeAll, describe, expect, it } from 'vitest';
import { createMatch3D, initPhysics3D, physics3DDiagnostics, assemblyMass } from '../src/engine/physics3d';
import { familyBuild } from '../src/domain/families';
import { CATALOGUE_VERSION } from '../src/domain/catalogue';
import { TUNING } from '../src/engine/tuning';
import type { MatchConfig } from '../src/engine/contracts';
import { createPower, powerStep, activatePower, counterContact, addHeat } from '../src/engine/powers';
const config=(a='vector',b='razor'):MatchConfig=>({engineVersion:'3d-1',seed:42,catalogueVersion:CATALOGUE_VERSION,tuningVersion:TUNING.version,builds:[familyBuild(a),familyBuild(b)]});
beforeAll(initPhysics3D);
describe('3D contact and power foundation',()=>{
 it('runs freely oriented, grounded tops with truthful RPM and finite energy',()=>{
  const e=createMatch3D({...config(),initial:[{xM:-.25,vxMps:0,vzMps:0},{xM:.25,vxMps:0,vzMps:0}]});
  const start=performance.now();try{for(let i=0;i<120;i++)e.step(1/60,{});const s=e.snapshot();console.log('3D 2 second rig',performance.now()-start,s.blades.map(b=>({grounded:b.pose?.grounded,rpm:b.rpm,tilt:b.pose?.tilt,y:b.pose?.yM,active:b.active,energy:b.mechanicalEnergyJ,heat:b.strain})));expect(s.blades.every(b=>b.rpm>2000&&b.rpm<15010&&b.pose&&b.pose.yM>-.1)).toBe(true);}finally{e.dispose();}expect(physics3DDiagnostics().active).toBe(0);
 },30000);
 it('resolves a physical component contact with world point and normal',()=>{
  const e=createMatch3D({...config('bulwark','razor'),initial:[{xM:-.04,zM:0,vxMps:.9,vzMps:0,tiltRad:.12},{xM:.04,zM:0,vxMps:-.9,vzMps:0,tiltRad:0}]});
  try{for(let i=0;i<30;i++)e.step(1/60,{});const hits=e.drainEvents().filter(e=>e.type==='contact');console.log('contacts',hits,e.snapshot().blades.map(b=>({x:b.xM,z:b.zM,rpm:b.rpm,tilt:b.pose?.tilt})));expect(hits.length).toBeGreaterThan(0);expect(hits[0].ownSlot).toBeTruthy();expect(hits[0].point?.y).toBeGreaterThan(0);expect(e.snapshot().blades.some(b=>b.integrity<b.maxIntegrity)).toBe(true);}finally{e.dispose();}
 },30000);
 it('derives mass and both principal inertias from five tiers',()=>{for(const f of ['bulwark','gyro','needle','viper']){const m=assemblyMass(familyBuild(f));expect(m.inertia.y).toBeGreaterThan(0);expect(m.inertia.x).toBeGreaterThan(0);expect(m.com).toBeGreaterThan(0);expect(m.mass).toBeLessThan(.09);}});
 it('prevents held-key repetition, rejects hot casts, and debits a missed counter',()=>{
  const s=createPower(familyBuild('razor'));for(let tick=1;tick<=1200;tick++)powerStep(s,tick/60,1/60,true,true);expect(s.reserve).toBe(s.family.coreJ); // An early held key cannot auto-fire when ready.
  powerStep(s,21,1/60,false,true);expect(powerStep(s,21.02,1/60,true,true).started).toBe(true);for(let t=22;t<40;t+=1/60)powerStep(s,t,1/60,true,true);expect(s.reserve).toBeCloseTo(2.1);
  addHeat(s,100);expect(activatePower(s,50,true)).toBe(false);
  const v=createPower(familyBuild('vector'));expect(activatePower(v,6,true)).toBe(true);expect(v.reserve).toBeCloseTo(3.8);counterContact(v,6.2,'tip',2,true);expect(v.phase).toBe('armed');powerStep(v,7.9,1/60,false,true);expect(v.phase).toBe('idle');expect(v.reserve).toBeCloseTo(3.8);
 });
});
