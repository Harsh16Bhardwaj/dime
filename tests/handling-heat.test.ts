import {expect,it} from 'vitest';
import {handlingHeat,impactHeat} from '../src/engine/handlingHeat';
import {addHeat,createPower,powerStep} from '../src/engine/powers';
import {familyBuild} from '../src/domain/families';
it('hard braking and turning heat more than steady driving, while coasting and airborne input do not',()=>{
 const steady=handlingHeat(1,0,1,0,1,0,1/60,true);
 const reverse=handlingHeat(1,0,-1,0,1,0,1/60,true);
 expect(reverse).toBeGreaterThan(steady*5);expect(steady).toBeGreaterThan(0);
 expect(handlingHeat(1,0,0,0,1,0,1/60,true)).toBe(0);
 expect(handlingHeat(1,0,-1,0,1,0,1/60,false)).toBe(0);
});
it('steady input has frame-independent heat rate and stronger impacts heat more',()=>{
 const total=(hz:number)=>Array.from({length:hz},()=>handlingHeat(.8,0,1,0,1,0,1/hz,true)).reduce((a,b)=>a+b,0);
 expect(total(30)).toBeCloseTo(total(120),8);
 expect(impactHeat(1.5,.06,false)).toBeGreaterThan(impactHeat(.2,.01,false));
 expect(impactHeat(1.5,.06,true)).toBeGreaterThan(impactHeat(1.5,.06,false));
});
it('overheat locks the core and cooling releases it at sixty',()=>{
 const p=createPower(familyBuild('razor'));addHeat(p,100);expect(p.latched).toBe(true);
 expect(powerStep(p,7,1/60,true,true).started).toBe(false);
 for(let t=8;t<=21;t++)powerStep(p,t,1,false,true);
 expect(p.strain).toBeLessThanOrEqual(60);expect(p.latched).toBe(false);
});
