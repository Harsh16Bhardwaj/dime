import{test}from'node:test';
import assert from'node:assert/strict';
import{SPEC,FAMILY,PART,makeBuild,deriveBuild,quoteUpgrade,quoteMastery,upgradeAllocation,createPowerState,beginPower,advancePower,cancelPower,triggerCounter,energyAccountedMicroJ,addStrain,reward}from'./rules.mjs';
const clone=v=>JSON.parse(JSON.stringify(v));
test('all eight full builds satisfy the declared budget, seven distinct stats and bounded maximum progression',()=>{
 assert.equal(SPEC.families.length,8);assert.equal(SPEC.parts.length,40);assert.equal(new Set(SPEC.parts.map(p=>p.id)).size,40);
 for(const f of SPEC.families){const base=deriveBuild(makeBuild(f.id)),max=deriveBuild(makeBuild(f.id,10,5));assert.deepEqual(base.stats,f.stats);assert.equal(base.score,f.elite?634:600);assert.equal(max.score,f.elite?754:720);for(const stat of SPEC.stats){assert.equal(max.stats[stat],f.stats[stat]+10);assert.ok(max.stats[stat]<100);}assert.ok(f.counters.length>=2);for(const target of f.counters)assert.ok(!FAMILY[target].counters.includes(f.id),'No contradictory counter pair');}
});
test('every supported stat path improves only the quoted stat; no whole-part level or mastery stat bundle',()=>{
 for(const part of SPEC.parts)for(const stat of part.upgradeStats)for(let level=1;level<10;level++){
  const build=makeBuild(part.family);build.parts[part.slot].levels[stat]=level;const frozen=JSON.stringify(build),before=deriveBuild(build),q=quoteUpgrade(build,part.slot,stat,5),after=deriveBuild(q.build);
  assert.equal(JSON.stringify(build),frozen);assert.ok(q.after>q.before);assert.equal(q.costCredits,SPEC.upgradeCosts[level-1]);for(const s of SPEC.stats)if(s!==stat)assert.equal(before.stats[s],after.stats[s]);
 }
 const b=makeBuild('bulwark'),q=quoteMastery(b,5);assert.deepEqual(deriveBuild(b).stats,deriveBuild(q.build).stats);assert.throws(()=>quoteUpgrade(b,'tip','attack',5),/Unsupported/);assert.throws(()=>quoteUpgrade(makeBuild('gyro',2),'ring','attack',1),/Forge/);assert.throws(()=>quoteMastery(b,1),/Forge/);assert.throws(()=>quoteUpgrade(makeBuild('gyro',10),'ring','attack',5),/Maximum/);
});
test('allocation is exact, monotonic and cannot hide over-budget parts behind low upgrade ranks',()=>{
 for(const stat of SPEC.stats){let prev={};for(let level=1;level<=10;level++){const a=upgradeAllocation(stat,level);assert.equal(Object.values(a).reduce((x,y)=>x+y,0),SPEC.levelGrowthMilli[level-1]);for(const [slot,value]of Object.entries(a))assert.ok(value>=(prev[slot]??0));prev=a;}}
 const b=makeBuild('gyro');b.parts.core.partId='vector-core';b.parts.ring.partId='bulwark-ring';b.parts.disc.partId='monolith-disc';b.parts.hub.partId='monolith-hub';b.parts.tip.partId='viper-tip';const d=deriveBuild(b,{enforceBudget:false});assert.ok(d.baseLoadMilli>SPEC.baseBudgetMilli);assert.throws(()=>deriveBuild(b),/budget/);assert.throws(()=>deriveBuild({...b,parts:{...b.parts,ring:{partId:'viper-tip',levels:{}}}}),/slot/);
});
test('all powers have finite identical-per-mastery cast counts, readiness, cooldown and exact energy accounting',()=>{
 for(const f of SPEC.families)for(let mastery=1;mastery<=5;mastery++){
  let s=createPowerState(f.id,mastery);assert.throws(()=>beginPower(s,5999),/ready/);let casts=0;
  for(let n=0;n<10;n++){
   if(s.reserveMicroJ<f.power.costMicroJ)break;
   const now=Math.max(s.readyAtMs,s.lastAtMs)+10000;s=beginPower(s,now);assert.throws(()=>beginPower(s,now),/ready/);
   if(f.id==='vector')s=triggerCounter(s,now+10,{ownSlot:'ring',closingSpeedMps:1});
   const end=s.endAtMs;for(let t=s.lastAtMs+17;t<end;t+=17){s=advancePower(s,t);assert.equal(energyAccountedMicroJ(s),f.capacityMicroJ);}
   s=advancePower(s,end);assert.equal(energyAccountedMicroJ(s),f.capacityMicroJ);assert.equal(s.phase,'idle');casts++;
  }
  assert.equal(casts,Math.floor(f.capacityMicroJ/f.power.costMicroJ));assert.throws(()=>beginPower(s,s.readyAtMs+10000),/charge/);
 }
});
test('VECTOR needs a real eligible grounded guard hit within its window and a missed arm still costs energy',()=>{
 const s=beginPower(createPowerState('vector'),6000);assert.equal(s.phase,'armed');assert.equal(s.heatMicroJ,600000);
 for(const contact of [{ownSlot:'tip',closingSpeedMps:1},{ownSlot:'hub',closingSpeedMps:1},{ownSlot:'ring',closingSpeedMps:.1},{ownSlot:'disc',closingSpeedMps:1,grounded:false}])assert.equal(triggerCounter(s,6100,contact).phase,'armed');
 assert.equal(triggerCounter(s,6100,{ownSlot:'disc',closingSpeedMps:.5}).phase,'active');const missed=advancePower(s,6900);assert.equal(missed.phase,'idle');assert.equal(missed.reserveMicroJ,3800000);assert.equal(energyAccountedMicroJ(missed),4400000);assert.throws(()=>beginPower(missed,6900),/ready/);assert.equal(triggerCounter(s,6900,{ownSlot:'ring',closingSpeedMps:1}).phase,'idle');
});
test('cancel, infeasible work, airborne motion and strain cannot create energy or bypass cooldowns',()=>{
 for(const f of SPEC.families){let s=beginPower(createPowerState(f.id),6000);if(f.id==='vector')s=triggerCounter(s,6010,{ownSlot:'ring',closingSpeedMps:1});s=cancelPower(s,s.startAtMs+100);assert.equal(energyAccountedMicroJ(s),f.capacityMicroJ);assert.equal(s.committedMicroJ,0);assert.throws(()=>beginPower(s,s.lastAtMs),/ready/);}
 let r=beginPower(createPowerState('razor'),6000);r=advancePower(r,6450,{acceptedFraction:0});assert.equal(r.releasedWorkMicroJ,0);assert.equal(energyAccountedMicroJ(r),4200000);
 assert.throws(()=>beginPower(createPowerState('gyro'),6000,{grounded:false}),/Ground/);let g=beginPower(createPowerState('gyro'),6000);g=advancePower(g,6100,{grounded:false});assert.equal(g.phase,'idle');assert.equal(g.releasedWorkMicroJ,0);assert.equal(energyAccountedMicroJ(g),4500000);
 const locked=addStrain(createPowerState('bulwark'),100);assert.throws(()=>beginPower(locked,6000),/strain/);const cooled=advancePower(locked,14000);assert.equal(cooled.latched,false);assert.doesNotThrow(()=>beginPower(cooled,14000));
 assert.throws(()=>advancePower(createPowerState('gyro'),-1),/time/);
});
test('fixed-efficiency release is independent of budget-update cadence and metadata never mutates',()=>{
 const original=JSON.stringify(SPEC);for(const id of ['gyro','needle','razor','hammer','viper']){const initial=beginPower(createPowerState(id,5),6000),end=initial.endAtMs;const one=advancePower(initial,end);let many=clone(initial);for(let t=6013;t<end;t+=13)many=advancePower(many,t);many=advancePower(many,end);assert.equal(one.releasedWorkMicroJ,many.releasedWorkMicroJ);assert.equal(one.heatMicroJ,many.heatMicroJ);}assert.equal(JSON.stringify(SPEC),original);
});
test('progression gives early choices and bounded costs; practice/replay remain excluded',()=>{
 assert.equal(Object.keys(makeBuild('vector').parts).flatMap(slot=>PART[`vector-${slot}`].upgradeStats).length,16);assert.equal(SPEC.upgradeCosts.reduce((a,b)=>a+b,0),1330);assert.equal(SPEC.masteryCosts.reduce((a,b)=>a+b,0),1460);assert.equal(16*1330+1460,22740);
 assert.deepEqual(reward({won:true,dailyOrdinal:1}),{credits:120,xp:30});assert.deepEqual(reward({won:false,dailyOrdinal:4}),{credits:60,xp:20});assert.deepEqual(reward({mode:'practice',won:true}),{credits:0,xp:0});assert.deepEqual(reward({replay:true,won:true}),{credits:0,xp:0});
 for(const f of SPEC.families){assert.equal(f.capacityMicroJ,Math.round(f.coreJ*1e6));assert.ok(f.power.values.every((v,i)=>v>0&&v<=1&&(i===0||v>f.power.values[i-1])));assert.ok(Math.abs(Object.values(f.power.workSplit).reduce((a,b)=>a+b,0)-(f.power.mechanicalEfficiency===0?0:1))<1e-9);}
});
