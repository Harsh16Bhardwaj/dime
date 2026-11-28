import {beforeAll,it,expect} from 'vitest';
import {createMatch3D,initPhysics3D,physics3DDiagnostics} from '../src/engine/physics3d';
import {outline,stadiumFloor,inBounds,bombAt,wallSegments} from '../src/engine/stadiums';
import {familyBuild} from '../src/domain/families';
import {CATALOGUE_VERSION} from '../src/domain/catalogue';
import {TUNING} from '../src/engine/tuning';
import type {ArenaId} from '../src/engine/arenas';
beforeAll(initPhysics3D);
const config={engineVersion:'3d-1' as const,seed:0,catalogueVersion:CATALOGUE_VERSION,tuningVersion:TUNING.version,builds:[familyBuild('vector'),familyBuild('razor')]};
it('uses polygon boundaries, valid floor triangles and open foosball goals',()=>{
 for(const id of ['foundry','blast','foosball','crossfire'] as ArenaId[]){expect(outline(id)!.length).toBeGreaterThanOrEqual(4);const f=stadiumFloor(id)!;expect([...f.vertices].every(Number.isFinite)).toBe(true);expect(Math.max(...f.indices)).toBeLessThan(f.vertices.length/3);expect(inBounds(id,0,0)).toBe(true);}
 expect(inBounds('foundry',.82,.5,0)).toBe(true);expect(inBounds('crossfire',.7,.4,0)).toBe(false);
 expect(wallSegments('foosball').some(s=>Math.abs(s.x)>.87&&Math.abs(s.z)<.18)).toBe(false);
});
it('bomb has a two-second warning, deterministic location and one timed detonation',()=>{
 expect(bombAt(239,0).warning).toBe(false);expect(bombAt(240,0).warning).toBe(true);expect(bombAt(359,0).warning).toBe(true);expect(bombAt(360,0).blast).toBe(true);expect(bombAt(378,0).blast).toBe(false);
 const e=createMatch3D({...config,arenaId:'blast',initial:[{xM:0,zM:0,vxMps:0,vzMps:0,tiltRad:0},{xM:.65,zM:0,vxMps:0,vzMps:0,tiltRad:0}]});try{for(let n=0;n<390;n++)e.step(1/60,{});const s=e.snapshot(),bombs=e.drainEvents().filter(e=>e.type==='hazard'&&e.reason==='BOMB');expect(bombs).toHaveLength(1);expect(s.blades[0].impactDamage).toBeGreaterThan(5);expect(s.blades.every(b=>Number.isFinite(b.rpm)&&b.integrity>=0)).toBe(true);expect(s.blades[0].chargeJ).toBe(4.4);}finally{e.dispose();}
},15000);
it.each(['foundry','foosball','crossfire'] as ArenaId[])('physical %s hazard produces a real contact event',arenaId=>{
 const pos=arenaId==='foundry'?{xM:-.36,zM:-.22,vxMps:-.3}:arenaId==='crossfire'?{xM:.33,zM:0,vxMps:.8}:{xM:.04,zM:0,vxMps:0};
 const e=createMatch3D({...config,arenaId,initial:[{...pos,vzMps:0,tiltRad:0},{xM:-.65,zM:.3,vxMps:0,vzMps:0,tiltRad:0}]});try{for(let n=0;n<120;n++)e.step(1/60,{});const events=e.drainEvents().filter(e=>e.type==='hazard'&&e.participantId==='player');expect(events.length).toBeGreaterThan(0);expect(e.snapshot().blades[0].impactDamage).toBeGreaterThan(0);}finally{e.dispose();}
},15000);
it('foosball goals allow an actual ring-out instead of an invisible circular wall',()=>{const e=createMatch3D({...config,arenaId:'foosball',initial:[{xM:.78,zM:0,vxMps:1.3,vzMps:0,tiltRad:0},{xM:-.65,zM:.3,vxMps:0,vzMps:0,tiltRad:0}]});try{for(let n=0;n<120;n++)e.step(1/60,{});expect(e.snapshot().blades[0].eliminatedBy).toBe('ring-out');}finally{e.dispose();}expect(physics3DDiagnostics().active).toBe(0);});
