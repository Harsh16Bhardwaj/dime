import{readFileSync}from'node:fs';
import{URL}from'node:url';
export const SPEC=JSON.parse(readFileSync(new URL('./catalogue.json',import.meta.url),'utf8'));
export const FAMILY=Object.fromEntries(SPEC.families.map(f=>[f.id,f]));
export const PART=Object.fromEntries(SPEC.parts.map(p=>[p.id,p]));
const copy=value=>JSON.parse(JSON.stringify(value));
function integer(value,min,max,label){if(!Number.isInteger(value)||value<min||value>max)throw Error(`Invalid ${label}`);}

/** Integer largest-remainder allocation makes each full stat path total exactly +10. */
export function upgradeAllocation(stat,level){
 integer(level,1,10,'level');if(!SPEC.stats.includes(stat))throw Error('Unknown stat');
 const target=SPEC.levelGrowthMilli[level-1],j=SPEC.stats.indexOf(stat);
 const eligible=SPEC.slots.filter(slot=>SPEC.eligible[slot].includes(stat));
 const total=eligible.reduce((sum,slot)=>sum+SPEC.weightsMilli[slot][j],0);
 const values=eligible.map((slot,index)=>{const raw=target*SPEC.weightsMilli[slot][j]/total;return{slot,index,value:Math.floor(raw),fraction:raw-Math.floor(raw)};});
 let remaining=target-values.reduce((sum,v)=>sum+v.value,0);
 for(const item of [...values].sort((a,b)=>b.fraction-a.fraction||a.index-b.index)){if(!remaining)break;item.value++;remaining--;}
 return Object.fromEntries(values.map(v=>[v.slot,v.value]));
}
export function makeBuild(familyId,level=1,mastery=1){
 if(!FAMILY[familyId])throw Error('Unknown family');integer(level,1,10,'level');integer(mastery,1,5,'mastery');
 return{parts:Object.fromEntries(SPEC.slots.map(slot=>[slot,{partId:`${familyId}-${slot}`,levels:Object.fromEntries(SPEC.eligible[slot].map(stat=>[stat,level]))}])),mastery};
}
export function deriveBuild(build,{enforceBudget=true}={}){
 integer(build.mastery,1,5,'mastery');if(Object.keys(build.parts).length!==5)throw Error('Exactly five slots required');
 const statsMilli=Object.fromEntries(SPEC.stats.map(stat=>[stat,0]));let baseLoadMilli=0;
 for(const slot of SPEC.slots){
  const owned=build.parts[slot],part=PART[owned?.partId];if(!part||part.slot!==slot)throw Error('Wrong component slot');
  for(const stat of Object.keys(owned.levels))if(!part.upgradeStats.includes(stat))throw Error('Unsupported upgrade');
  for(const stat of SPEC.stats){
   const base=part.baseContributionMilli[stat];statsMilli[stat]+=base;baseLoadMilli+=base;
   if(part.upgradeStats.includes(stat)){const rank=owned.levels[stat]??1;integer(rank,1,10,'level');statsMilli[stat]+=upgradeAllocation(stat,rank)[slot];}
  }
 }
 if(enforceBudget&&baseLoadMilli>SPEC.baseBudgetMilli)throw Error('Assembly exceeds base power budget');
 for(const value of Object.values(statsMilli))if(value<0||value>100000)throw Error('Rating outside range');
 return{baseLoadMilli,baseCapMilli:SPEC.baseBudgetMilli,stats:Object.fromEntries(SPEC.stats.map(stat=>[stat,statsMilli[stat]/1000])),score:Math.round(Object.values(statsMilli).reduce((a,b)=>a+b,0)/700)+SPEC.masteryPowerBonus[build.mastery-1],power:FAMILY[PART[build.parts.core.partId].family].power.name};
}
export function quoteUpgrade(build,slot,stat,forgeLevel){
 integer(forgeLevel,1,5,'forge');const part=PART[build.parts[slot]?.partId];
 if(!part||!part.upgradeStats.includes(stat))throw Error('Unsupported upgrade');
 const rank=build.parts[slot].levels[stat]??1;integer(rank,1,10,'level');
 if(rank>=10)throw Error('Maximum level');if(rank>=SPEC.forges[forgeLevel-1].statCap)throw Error('Forge cap reached');
 const before=deriveBuild(build),next=copy(build);next.parts[slot].levels[stat]=rank+1;const after=deriveBuild(next);
 return{from:rank,to:rank+1,costCredits:SPEC.upgradeCosts[rank-1],changedStat:stat,before:before.stats[stat],after:after.stats[stat],powerBefore:before.score,powerAfter:after.score,build:next};
}
export function quoteMastery(build,forgeLevel){
 integer(forgeLevel,1,5,'forge');integer(build.mastery,1,5,'mastery');
 if(build.mastery>=5)throw Error('Maximum mastery');if(build.mastery>=SPEC.forges[forgeLevel-1].masteryCap)throw Error('Forge mastery cap reached');
 const family=FAMILY[PART[build.parts.core.partId].family],next={...copy(build),mastery:build.mastery+1};
 return{from:build.mastery,to:next.mastery,costCredits:SPEC.masteryCosts[build.mastery-1],parameter:family.power.parameter,before:family.power.values[build.mastery-1],after:family.power.values[next.mastery-1],build:next};
}
export function reward({mode='career',replay=false,won=false,dailyOrdinal=4}={}){
 if(mode!=='career'||replay)return{credits:0,xp:0};integer(dailyOrdinal,1,100000,'daily ordinal');
 return{credits:SPEC.rewards.participationCredits+(won?SPEC.rewards.victoryBonusCredits:0)+(dailyOrdinal<=3?SPEC.rewards.firstThreeDailyBonusCredits:0),xp:SPEC.rewards.participationXp+(won?SPEC.rewards.victoryBonusXp:0)};
}

/** Pure actuator-budget contract only. This does not simulate contacts or apply forces. */
export function createPowerState(familyId,mastery=1){
 const f=FAMILY[familyId];if(!f)throw Error('Unknown family');integer(mastery,1,5,'mastery');
 return{familyId,mastery,phase:'idle',reserveMicroJ:f.capacityMicroJ,committedMicroJ:0,releasedWorkMicroJ:0,heatMicroJ:0,strain:0,latched:false,lastAtMs:0,readyAtMs:SPEC.initialReadyMs,startAtMs:0,endAtMs:0,activeBudgetMicroJ:0,processedMicroJ:0,processedWorkMicroJ:0};
}
export function advancePower(previous,nowMs,{grounded=true,acceptedFraction=1}={}){
 integer(nowMs,previous.lastAtMs,Number.MAX_SAFE_INTEGER,'time');if(!Number.isFinite(acceptedFraction)||acceptedFraction<0||acceptedFraction>1)throw Error('Invalid work acceptance');
 const s=copy(previous),f=FAMILY[s.familyId],p=f.power;
 s.strain=Math.max(0,s.strain-(nowMs-s.lastAtMs)/1000*SPEC.strain.coolingPerSecond);s.lastAtMs=nowMs;if(s.latched&&s.strain<=SPEC.strain.releaseAt)s.latched=false;
 if(s.phase==='armed'&&nowMs>=s.endAtMs)s.phase='idle';
 if(s.phase==='active'){
  if(s.latched||p.grounded&&!grounded){s.heatMicroJ+=s.committedMicroJ;s.committedMicroJ=0;s.phase='idle';return s;}
  const elapsed=Math.max(0,Math.min(nowMs-s.startAtMs,p.durationMs));
  const target=Math.round(s.activeBudgetMicroJ*elapsed/p.durationMs),delta=target-s.processedMicroJ;
  const efficiency=p.parameter==='mechanicalEfficiency'?p.values[s.mastery-1]:p.mechanicalEfficiency;
  // Work here is an upper allowance accepted by an external actuator/physics adapter.
  const idealDelta=Math.round(target*efficiency)-Math.round(s.processedMicroJ*efficiency);
  const work=Math.min(delta,Math.round(idealDelta*acceptedFraction));
  s.committedMicroJ-=delta;s.releasedWorkMicroJ+=work;s.heatMicroJ+=delta-work;s.processedMicroJ=target;s.processedWorkMicroJ+=work;
  if(nowMs>=s.endAtMs)s.phase='idle';
 }
 return s;
}
function requireReady(s,f,nowMs,{grounded=true}={}){
 if(s.phase!=='idle'||nowMs<s.readyAtMs)throw Error('Not ready');
 if(s.latched||s.strain>=SPEC.strain.activationMaximumExclusive)throw Error('Core strain prevents activation');
 if(s.strain+f.power.strain>=SPEC.strain.lockAt)throw Error('Projected strain prevents activation');
 if(f.power.grounded&&!grounded)throw Error('Ground contact required');
 if(s.reserveMicroJ<f.power.costMicroJ)throw Error('Insufficient finite charge');
}
export function beginPower(previous,nowMs,constraints={}){
 const s=advancePower(previous,nowMs,constraints),f=FAMILY[s.familyId],p=f.power;requireReady(s,f,nowMs,constraints);
 s.startAtMs=nowMs;s.processedMicroJ=0;s.processedWorkMicroJ=0;
 if(p.kind==='contact_counter'){
  const arm=Math.round(p.armingJ*1e6);s.reserveMicroJ-=arm;s.heatMicroJ+=arm;s.strain+=p.armingStrain;s.phase='armed';s.endAtMs=nowMs+p.windowMs;s.readyAtMs=s.endAtMs+p.cooldownMs;
 }else{
  s.reserveMicroJ-=p.costMicroJ;s.committedMicroJ=p.costMicroJ;s.activeBudgetMicroJ=p.costMicroJ;s.phase='active';s.endAtMs=nowMs+p.durationMs;s.readyAtMs=s.endAtMs+p.cooldownMs;s.strain+=p.strain;
 }
 if(s.strain>=SPEC.strain.lockAt)s.latched=true;
 return s;
}
export function triggerCounter(previous,nowMs,{ownSlot,closingSpeedMps,grounded=true}={}){
 const s=advancePower(previous,nowMs,{grounded}),p=FAMILY[s.familyId].power;
 if(p.kind!=='contact_counter'||s.phase!=='armed')return s;
 if(s.latched||s.strain+p.strain-p.armingStrain>=SPEC.strain.lockAt||!grounded||!p.eligibleContactSlots.includes(ownSlot)||!Number.isFinite(closingSpeedMps)||closingSpeedMps<p.minimumClosingSpeedMps)return s;
 const remaining=p.costMicroJ-Math.round(p.armingJ*1e6);if(s.reserveMicroJ<remaining)throw Error('Corrupt counter reserve');
 s.reserveMicroJ-=remaining;s.committedMicroJ=remaining;s.activeBudgetMicroJ=remaining;s.processedMicroJ=0;s.processedWorkMicroJ=0;s.phase='active';s.startAtMs=nowMs;s.endAtMs=nowMs+p.durationMs;s.readyAtMs=s.endAtMs+p.cooldownMs;s.strain+=p.strain-p.armingStrain;if(s.strain>=SPEC.strain.lockAt)s.latched=true;return s;
}
export function cancelPower(previous,nowMs){const s=advancePower(previous,nowMs);s.heatMicroJ+=s.committedMicroJ;s.committedMicroJ=0;s.phase='idle';return s;}
export function addStrain(previous,amount){if(!Number.isFinite(amount)||amount<0)throw Error('Invalid strain');const s=copy(previous);s.strain=Math.min(100,s.strain+amount);if(s.strain>=100)s.latched=true;return s;}
export function energyAccountedMicroJ(s){return s.reserveMicroJ+s.committedMicroJ+s.releasedWorkMicroJ+s.heatMicroJ;}
