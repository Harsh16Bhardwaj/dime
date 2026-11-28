import{writeFileSync,mkdirSync,readFileSync}from'node:fs';
import{createHash}from'node:crypto';
import{URL}from'node:url';
import process from'node:process';
import{SPEC,makeBuild,deriveBuild}from'./rules.mjs';
const root=new URL('../../',import.meta.url),out=new URL('docs/balance/',root);mkdirSync(out,{recursive:true});
let combinations=0,legal=0,overBudget=0,minPower=Infinity,maxPower=-Infinity,maxUpgradedPower=-Infinity,maxRawLoadMilli=0,strongestExample=null;
const maxStats=Object.fromEntries(SPEC.stats.map(s=>[s,-Infinity]));
const bySlot=Object.fromEntries(SPEC.slots.map(slot=>[slot,SPEC.parts.filter(p=>p.slot===slot)]));
function visit(parts,depth){
 if(depth<5){const slot=SPEC.slots[depth];for(const part of bySlot[slot])visit({...parts,[slot]:{partId:part.id,levels:{}}},depth+1);return;}
 combinations++;const build={parts,mastery:1},raw=deriveBuild(build,{enforceBudget:false});maxRawLoadMilli=Math.max(maxRawLoadMilli,raw.baseLoadMilli);
 if(raw.baseLoadMilli>SPEC.baseBudgetMilli){overBudget++;return;}
 legal++;minPower=Math.min(minPower,raw.score);if(raw.score>maxPower){maxPower=raw.score;strongestExample=Object.fromEntries(SPEC.slots.map(s=>[s,parts[s].partId]));}
 const max={parts:Object.fromEntries(SPEC.slots.map(slot=>[slot,{...parts[slot],levels:Object.fromEntries(SPEC.eligible[slot].map(stat=>[stat,10]))}])),mastery:5},derived=deriveBuild(max);
 maxUpgradedPower=Math.max(maxUpgradedPower,derived.score);for(const stat of SPEC.stats)maxStats[stat]=Math.max(maxStats[stat],derived.stats[stat]);
}
visit({},0);
const dominated=[];
for(const slot of SPEC.slots)for(const a of bySlot[slot])for(const b of bySlot[slot])if(a.id!==b.id&&SPEC.stats.every(s=>a.baseContributionMilli[s]>=b.baseContributionMilli[s])&&SPEC.stats.some(s=>a.baseContributionMilli[s]>b.baseContributionMilli[s])&&a.priceCredits<=b.priceCredits)dominated.push({better:a.id,worse:b.id});
const csv=['part_id,family,slot,forge,price_credits,mass_target_g,base_load_points,'+SPEC.stats.map(s=>s+'_contribution').join(',')+',upgradeable_stats'];
for(const p of SPEC.parts)csv.push([p.id,p.family,p.slot,p.unlockForge,p.priceCredits,p.massTargetG,Object.values(p.baseContributionMilli).reduce((a,b)=>a+b,0)/1000,...SPEC.stats.map(s=>p.baseContributionMilli[s]/1000),p.upgradeStats.join('|')].join(','));
writeFileSync(new URL('component-stats.csv',out),csv.join('\n')+'\n');
const families=SPEC.families.map(f=>({family:f.id,base:deriveBuild(makeBuild(f.id)).score,max:deriveBuild(makeBuild(f.id,10,5)).score,baseStats:f.stats,partSetPrice:SPEC.parts.filter(p=>p.family===f.id).reduce((a,b)=>a+b.priceCredits,0),capacityJ:f.coreJ,power:f.power.name,fullCasts:Math.floor(f.capacityMicroJ/f.power.costMicroJ),minimumCastsAcrossMastery:Math.floor(f.capacityMicroJ/f.power.costMicroJ)}));
const artHash=createHash('sha256').update(readFileSync(new URL(SPEC.approvedArt.path,root))).digest('hex');if(artHash!==SPEC.approvedArt.sha256)throw Error('Approved graphics reference changed');
const report={generatedAt:new Date().toISOString(),designVersion:SPEC.version,status:'Mathematical authoring audit only; no 3D battles or human win rates simulated',partCount:SPEC.parts.length,combinations,legalByStatBudget:legal,overBudget,minBasePower:minPower,maxBasePower:maxPower,maxUpgradedPower,maxRawLoadPoints:maxRawLoadMilli/1000,maxStatAtFullUpgrades:maxStats,strongestBaseExample:strongestExample,ratingAndPriceParetoDominance:dominated,families,progression:{tracksPerCompleteBuild:16,perTrackToL10:SPEC.upgradeCosts.reduce((a,b)=>a+b,0),coreMasteryToL5:SPEC.masteryCosts.reduce((a,b)=>a+b,0),totalCompleteBuildUpgradeCredits:16*SPEC.upgradeCosts.reduce((a,b)=>a+b,0)+SPEC.masteryCosts.reduce((a,b)=>a+b,0)},approvedArtHashMatches:true,limits:['Budget legality does not validate geometric clearance.','Power rating is not a predicted win rate.','Counters are design hypotheses, not hidden damage multipliers.','Ability work budgets need a physical actuator/contact implementation.']};
writeFileSync(new URL('power-audit.json',out),JSON.stringify(report,null,2)+'\n');
if(combinations!==32768||maxUpgradedPower>754||families.some(f=>f.max>754)||dominated.length)throw Error('Design audit failed');
process.stdout.write(JSON.stringify({combinations,legal,overBudget,partCount:SPEC.parts.length,maxBasePower:maxPower,dominated:dominated.length,families,progression:report.progression},null,2)+'\n');
