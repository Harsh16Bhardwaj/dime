import {beforeAll,it,expect} from 'vitest';
import {initPhysics3D,createMatch3D,physics3DDiagnostics} from '../src/engine/physics3d';
import {surfaceVelocity,ARENAS,ROTOR_RADIUS} from '../src/engine/arenas';
import {familyBuild} from '../src/domain/families';
import {CATALOGUE_VERSION} from '../src/domain/catalogue';
import {TUNING} from '../src/engine/tuning';
beforeAll(initPhysics3D);
const config={engineVersion:'3d-1' as const,seed:33,catalogueVersion:CATALOGUE_VERSION,tuningVersion:TUNING.version,builds:[familyBuild('bulwark'),familyBuild('gyro')]};
it('rotor has a moving center and a static outer region',()=>{expect(surfaceVelocity('rotor',.2,0).z).toBeLessThan(0);expect(surfaceVelocity('rotor',ROTOR_RADIUS+.01,0)).toEqual({x:0,z:0});expect(surfaceVelocity('honeycomb',.2,0)).toEqual({x:0,z:0});});
it.each(ARENAS)('runs $name with valid contacts, finite state and deterministic disposal',({id})=>{const e=createMatch3D({...config,arenaId:id});try{for(let n=0;n<180;n++)e.step(1/60,{});const s=e.snapshot();expect(s.blades.every(b=>Number.isFinite(b.rpm)&&Number.isFinite(b.pose?.yM)&&b.chargeJ>0)).toBe(true);}finally{e.dispose();}expect(physics3DDiagnostics().active).toBe(0);},10000);
it('rotating surface actually moves a grounded top',()=>{const run=(arenaId:'classic'|'rotor')=>{const e=createMatch3D({...config,arenaId,initial:[{xM:.2,zM:0,vxMps:0,vzMps:0,tiltRad:0},{xM:-.65,zM:0,vxMps:0,vzMps:0,tiltRad:0}]});try{for(let n=0;n<120;n++)e.step(1/60,{});return e.snapshot().blades[0].zM;}finally{e.dispose();}};expect(Math.abs(run('rotor')-run('classic'))).toBeGreaterThan(.01);});

