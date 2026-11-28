import {RemoteSession} from '../src/services/online';
import {beforeAll,expect,it} from 'vitest';
import {initPhysics3D,createMatch3D} from '../src/engine/physics3d';
import {familyBuild} from '../src/domain/families';
import {CATALOGUE_VERSION} from '../src/domain/catalogue';
import {TUNING} from '../src/engine/tuning';
const config={engineVersion:'3d-1' as const,seed:42,catalogueVersion:CATALOGUE_VERSION,tuningVersion:TUNING.version,builds:['razor','gyro','viper','needle'].map(familyBuild),teams:[0,1,0,1]};
beforeAll(initPhysics3D);
it('continues after a teammate leaves and ends only when one entire side is eliminated',()=>{const e=createMatch3D(config);try{e.forfeit!('player');e.step(1/60,{});expect(e.snapshot().result).toBeNull();expect(e.snapshot().blades[2].active).toBe(true);e.forfeit!('rival');e.forfeit!('blade-4');e.step(1/60,{});expect(e.snapshot().result).toMatchObject({winnerId:'blade-3',winnerTeam:0});}finally{e.dispose();}});
it('rejects malformed and single-sided team configurations',()=>{expect(()=>createMatch3D({...config,teams:[0,1]})).toThrow('teams');expect(()=>createMatch3D({...config,teams:[0,0,0,0]})).toThrow('teams');});

it('maps all four player perspectives and shows victory to both teammates',()=>{const e=createMatch3D(config);try{e.forfeit!('player');e.forfeit!('blade-3');e.step(1/60,{});const snapshot=e.snapshot();for(const seat of [1,3]){const remote=new RemoteSession('test',seat,config,snapshot,()=>{});expect(remote.current.blades[0].id).toBe('player');expect(remote.current.blades[0].team).toBe(0);expect(remote.current.blades[1].team).toBe(1);expect(remote.current.result?.winnerId).toBe('player');expect(remote.current.result?.winnerTeam).toBe(0);expect(remote.engine.config.builds[0].ring.definitionId).toBe(config.builds[seat].ring.definitionId);}}finally{e.dispose();}});
it('allows physical teammate contact without applying friendly impact damage',()=>{const e=createMatch3D({...config,teams:[0,0,1,1],builds:Array.from({length:4},()=>familyBuild('razor')),initial:[{xM:-.04,zM:0,vxMps:.8,vzMps:0},{xM:.04,zM:0,vxMps:-.8,vzMps:0},{xM:-.6,zM:.5,vxMps:0,vzMps:0},{xM:.6,zM:.5,vxMps:0,vzMps:0}]});try{for(let i=0;i<20;i++)e.step(1/60,{});expect(e.snapshot().blades[0].impactDamage).toBe(0);expect(e.snapshot().blades[1].impactDamage).toBe(0);}finally{e.dispose();}});
