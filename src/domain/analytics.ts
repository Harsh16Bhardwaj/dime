import {FOCUS,POLICIES,type ExperienceEvent,type ExperienceState} from './experiments';
import {SLOTS,STATS,type Slot,type Stat} from './catalogue';

export const MOCK_CPM_USD=2;
const DAY=86400000;
export interface AnalyticsFilter {
  now:number;
  traffic:'recorded'|'synthetic';
  source:ExperienceState['assignment']['source']|'all';
  population:'assigned'|'exposed';
}
export interface Retention {mature:number;returned:number;immature:number}
export interface Continuation {eligible:number;nextMatch:number;nextSession:number}
export function trafficOf(s:ExperienceState){
  return s.traffic==='synthetic'||s.events.some(e=>e.data.fixture===true)?'synthetic':'recorded';
}
function timestamp(e:ExperienceEvent){return Date.parse(e.at);}
function uniqueEvents(s:ExperienceState,now:number){
  return [...new Map(s.events.filter(e=>Number.isFinite(timestamp(e))&&timestamp(e)<=now).map(e=>[e.id,e])).values()]
    .sort((a,b)=>timestamp(a)-timestamp(b)||a.id.localeCompare(b.id));
}
function d1(states:ExperienceState[],experiment:string,now:number):Retention {
  const result={mature:0,returned:0,immature:0};
  for(const s of states){
    const assigned=s.events.find(e=>e.type==='experiment_assigned'&&e.data.experiment===experiment);
    if(!assigned)continue;
    const origin=timestamp(assigned);
    if(now<origin+2*DAY){result.immature++;continue;}
    result.mature++;
    if(s.events.some(e=>e.type==='session_started'&&timestamp(e)>=origin+DAY&&timestamp(e)<origin+2*DAY))result.returned++;
  }
  return result;
}
function continuation(states:ExperienceState[],boundary:(s:ExperienceState)=>ExperienceEvent|undefined):Continuation {
  const out={eligible:0,nextMatch:0,nextSession:0};
  for(const s of states){
    const anchor=boundary(s);if(!anchor)continue;out.eligible++;
    if(s.events.some(e=>e.type==='match_started'&&timestamp(e)>timestamp(anchor)))out.nextMatch++;
    if(s.events.some(e=>e.type==='session_started'&&timestamp(e)>timestamp(anchor)&&e.data.sessionId!==anchor.data.sessionId))out.nextSession++;
  }
  return out;
}
const counts=<T extends string>(values:readonly T[])=>Object.fromEntries(values.map(v=>[v,0])) as Record<T,number>;
function purchaseSummary(states:ExperienceState[]){
  const firstSlots=counts(SLOTS),spend=counts(SLOTS),upgrades=counts(STATS);
  let completedTwo=0,laterBuyers=0,purchases=0,initialPurchases=0,distinctSlotSum=0,completedMatches=0;
  for(const s of states){
    completedMatches+=new Set(s.completed).size;
    if(new Set(s.completed).size>=2)completedTwo++;
    const buys=s.events.filter(e=>e.type==='part-purchased'&&e.data.phase==='subsequent');
    initialPurchases+=s.events.filter(e=>e.type==='part-purchased'&&e.data.phase==='onboarding').length;
    if(buys.length){laterBuyers++;const slot=buys[0].data.slot as Slot;if(SLOTS.includes(slot))firstSlots[slot]++;}
    const slots=new Set<Slot>();
    for(const e of buys){const slot=e.data.slot as Slot;if(SLOTS.includes(slot)){slots.add(slot);const amount=Number(e.data.credits);if(Number.isFinite(amount)&&amount>=0)spend[slot]+=amount;}purchases++;}
    distinctSlotSum+=slots.size;
    for(const e of s.events.filter(e=>e.type==='stat-upgraded'&&e.data.phase==='subsequent')){const stat=e.data.stat as Stat;if(STATS.includes(stat))upgrades[stat]++;}
  }
  return {completedTwo,laterBuyers,purchases,initialPurchases,firstSlots,spend,upgrades,completedMatches,
    diversity:{sum:distinctSlotSum,denominator:laterBuyers,mean:laterBuyers?distinctSlotSum/laterBuyers:null}};
}
export function buildAnalytics(input:ExperienceState[],filter:AnalyticsFilter){
  const unique=[...new Map(input.map(s=>[s.id,s])).values()];
  const scoped=unique.filter(s=>trafficOf(s)===filter.traffic&&(filter.source==='all'||s.assignment.source===filter.source))
    .map(s=>({...s,events:uniqueEvents(s,filter.now)}));
  const legacy=scoped.filter(s=>s.events.some(e=>e.type==='legacy_progress_imported'));
  const cohorts=scoped.filter(s=>!legacy.includes(s));
  const onboarding=FOCUS.map(arm=>{
    const assigned=cohorts.filter(s=>s.assignment.focus===arm&&s.events.some(e=>e.type==='experiment_assigned'&&e.data.experiment===s.onboardingVersion));
    const exposed=assigned.filter(s=>s.events.some(e=>e.type==='experiment_exposed'&&e.data.variant===arm));
    const selected=filter.population==='assigned'?assigned:exposed;
    return {arm,assigned:assigned.length,exposed:exposed.length,selected:selected.length,...purchaseSummary(selected),
      continuation:continuation(selected,s=>s.events.find(e=>e.type==='onboarding_completed')),
      d1:d1(selected,'onboarding_focus_v1',filter.now)};
  });
  const ads=POLICIES.map(arm=>{
    const assigned=cohorts.filter(s=>s.assignment.adPolicy===arm&&s.events.some(e=>e.type==='experiment_assigned'&&e.data.experiment===s.adVersion));
    const exposed=assigned.filter(s=>s.events.some(e=>e.type==='ad_impression'));
    const selected=filter.population==='assigned'?assigned:exposed;
    const events=selected.flatMap(s=>s.events),number=(type:string)=>events.filter(e=>e.type===type).length;
    const impressions=number('ad_impression');
    return {arm,assigned:assigned.length,exposed:exposed.length,selected:selected.length,
      postOnboarding:selected.filter(s=>new Set(s.completed).size>=3).length,
      eligibleTransitions:number('ad_eligible'),impressions,dismissed:number('ad_dismissed'),cancelled:number('ad_cancelled'),abandoned:number('ad_abandoned'),
      simulatedUsd:impressions/1000*MOCK_CPM_USD,
      continuation:continuation(selected,s=>s.events.find(e=>filter.population==='exposed'?e.type==='ad_impression':e.type==='match_completed'&&Number(e.data.ordinal)===3)),
      d1:d1(selected,'ad_policy_v1',filter.now)};
  });
  const events=scoped.flatMap(s=>s.events).sort((a,b)=>timestamp(b)-timestamp(a)||a.id.localeCompare(b.id));
  const matches=events.filter(e=>e.type==='match_completed').map(e=>({id:e.id,profileId:e.profileId,at:e.at,matchId:String(e.data.matchId??''),
    result:e.data.result as {winnerId?:string|null;reason?:string;tick?:number}|undefined,
    maxRpm:typeof e.data.maxRpm==='number'?e.data.maxRpm:null,chargeUsed:typeof e.data.chargeUsed==='number'?e.data.chargeUsed:null}));
  return {generatedAt:new Date(filter.now).toISOString(),scope:filter,profiles:scoped.length,excludedLegacy:legacy.length,catalogueVersions:[...new Set(events.map(e=>e.catalogueVersion??'unknown historical build'))],
    sources:{flagsmith:scoped.filter(s=>s.assignment.source==='flagsmith').length,preview:scoped.filter(s=>s.assignment.source==='preview').length,fallback:scoped.filter(s=>s.assignment.source==='fallback').length},
    onboarding,ads,events,matches,simulatedCpmUsd:MOCK_CPM_USD};
}
export type AnalyticsReport=ReturnType<typeof buildAnalytics>;
