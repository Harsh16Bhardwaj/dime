import {beforeAll,it,expect} from 'vitest';
import {writeFileSync} from 'node:fs';
import {initPhysics3D,createMatch3D} from '../src/engine/physics3d';
import {familyBuild} from '../src/domain/families';
import {CATALOGUE_VERSION} from '../src/domain/catalogue';
import {TUNING} from '../src/engine/tuning';
import {botInput} from '../src/engine/bots';
beforeAll(initPhysics3D);
it('keeps arcade fights alive with repeated contacts and affordable steering',()=>{
 const reports=[];
 for(const seed of [42,85,117]){const e=createMatch3D({engineVersion:'3d-1',seed,catalogueVersion:CATALOGUE_VERSION,tuningVersion:TUNING.version,builds:[familyBuild('vector'),familyBuild('razor')]});
 try{for(let tick=0;tick<2400&&!e.snapshot().result;tick++){const s=e.snapshot();e.step(1/60,Object.fromEntries(s.blades.map(b=>[b.id,botInput(s,b.id,seed)])));}const s=e.snapshot(),hits=e.drainEvents().filter(e=>e.type==='contact');reports.push({seed,seconds:s.tick/60,result:s.result,contacts:hits.length,blades:s.blades.map(b=>({rpm:b.rpm,heat:b.strain,integrity:b.integrity}))});expect(s.tick/60).toBeGreaterThan(25);expect(hits.length).toBeGreaterThan(3);}finally{e.dispose();}}
 writeFileSync('docs/measurements/arcade-pacing.json',JSON.stringify(reports,null,2));
},60000);
