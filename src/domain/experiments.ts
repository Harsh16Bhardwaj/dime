import {CATALOGUE_VERSION,type Slot} from './catalogue';
export const FOCUS = ['ring_first','disc_first','balanced'] as const;
export const POLICIES = ['none','menu_return','post_win','post_match'] as const;
export type Focus = typeof FOCUS[number];
export type AdPolicy = typeof POLICIES[number];
export interface ExperienceConfig { focus: Focus; adPolicy: AdPolicy; adsEnabled: boolean; source: 'flagsmith'|'preview'|'fallback' }
export interface ExperienceEvent { id: string; at: string; type: string; profileId: string; catalogueVersion?:string; onboardingVersion: string; adVersion: string; focus: Focus; adPolicy: AdPolicy; source: ExperienceConfig['source']; data: Record<string, unknown> }
export interface AdClaim { id: string; matchId: string; sessionId: string; status: 'shown'|'dismissed'|'cancelled'|'abandoned' }
export interface ExperienceState { id: string; traffic?: 'recorded'|'synthetic'; assignment: ExperienceConfig; onboardingVersion: 'onboarding_focus_v1'; adVersion: 'ad_policy_v1'; completed: string[]; events: ExperienceEvent[]; claims: Record<string,AdClaim> }
export function hashIdentity(id: string) { let h=2166136261; for(const ch of id){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0; }
export function previewAssignment(id: string): ExperienceConfig {return {focus:FOCUS[hashIdentity('onboarding_focus_v1:'+id)%3],adPolicy:POLICIES[hashIdentity('ad_policy_v1:'+id)%4],adsEnabled:false,source:'preview'};}
export function safeConfig(values: {focus?:unknown; adPolicy?:unknown; adsEnabled?:unknown},source:ExperienceConfig['source']):ExperienceConfig {
 return {focus:FOCUS.includes(values.focus as Focus)?values.focus as Focus:'balanced',adPolicy:POLICIES.includes(values.adPolicy as AdPolicy)?values.adPolicy as AdPolicy:'none',adsEnabled:values.adsEnabled===true,source};
}
export function newExperience(id:string,config:ExperienceConfig,at:string):ExperienceState {
 const s:ExperienceState={id,assignment:{...config},onboardingVersion:'onboarding_focus_v1',adVersion:'ad_policy_v1',completed:[],events:[],claims:{}};
 addEvent(s,'assignment:onboarding_focus_v1','experiment_assigned',{experiment:'onboarding_focus_v1',variant:config.focus},at);
 addEvent(s,'assignment:ad_policy_v1','experiment_assigned',{experiment:'ad_policy_v1',variant:config.adPolicy},at);return s;
}
export function addEvent(s:ExperienceState,id:string,type:string,data:Record<string,unknown>,at:string) {
 if(s.events.some(e=>e.id===s.id+':'+id))return;
 s.events.push({id:s.id+':'+id,at,type,profileId:s.id,catalogueVersion:CATALOGUE_VERSION,onboardingVersion:s.onboardingVersion,adVersion:s.adVersion,focus:s.assignment.focus,adPolicy:s.assignment.adPolicy,source:s.assignment.source,data});
}
export function exposeMarket(s:ExperienceState,at:string) {if(s.completed.length<2)addEvent(s,'exposure:onboarding_focus_v1','experiment_exposed',{surface:'market',variant:s.assignment.focus},at);}
export function completeCareer(s:ExperienceState,matchId:string,data:Record<string,unknown>,at:string) {
 if(s.completed.includes(matchId))return;
 s.completed.push(matchId);addEvent(s,'match:'+matchId,'match_completed',{...data,matchId,ordinal:s.completed.length},at);
 if(s.completed.length===2)addEvent(s,'onboarding:complete','onboarding_completed',{},at);
}
export interface Transition { matchId:string; winnerId:string|null; sessionId:string; kind:'post_match'|'menu_return' }
export function adEligible(s:ExperienceState,t:Transition,enabled:boolean) {
 const ordinal=s.completed.indexOf(t.matchId)+1;
 if(!enabled||ordinal<=2||s.claims[t.matchId]||Object.values(s.claims).filter(c=>c.sessionId===t.sessionId).length>=2)return false;
 const policy=s.assignment.adPolicy;
 return policy==='menu_return'?t.kind==='menu_return':t.kind==='post_match'&&(policy==='post_match'||policy==='post_win'&&t.winnerId==='player');
}
export function claimAd(s:ExperienceState,t:Transition,enabled:boolean,at:string):AdClaim|null {
 if(!adEligible(s,t,enabled))return null;
 const claim:AdClaim={id:`ad:${s.adVersion}:${t.matchId}`,matchId:t.matchId,sessionId:t.sessionId,status:'shown'};
 s.claims[t.matchId]=claim;addEvent(s,'eligible:'+t.matchId,'ad_eligible',{...t},at);addEvent(s,claim.id,'ad_impression',{...t,creative:'dime-demo-1',durationSeconds:5,simulated:true},at);return claim;
}
export function closeAd(s:ExperienceState,matchId:string,status:Exclude<AdClaim['status'],'shown'>,at:string){const c=s.claims[matchId];if(!c||c.status!=='shown')return;c.status=status;addEvent(s,c.id+':closed','ad_'+status,{matchId,sessionId:c.sessionId},at);}
export function recordCommerce(s:ExperienceState,id:string,type:string,data:Record<string,unknown>,at:string){addEvent(s,'economy:'+id,type,{...data,phase:s.completed.length<2?'onboarding':'subsequent',completedMatches:s.completed.length},at);}
export function purchaseMetrics(s:ExperienceState){
 const buys=s.events.filter(e=>e.type==='part-purchased'&&e.data.phase==='subsequent');
 const spend:Partial<Record<Slot,number>>={};for(const e of buys){const slot=e.data.slot as Slot;if(slot)spend[slot]=(spend[slot]??0)+Number(e.data.credits??0);}
 return {completedMatches:s.completed.length,firstSubsequentSlot:buys[0]?.data.slot??null,spendBySlot:spend,subsequentPurchases:buys.length,upgradeChoices:s.events.filter(e=>e.type==='stat-upgraded').map(e=>({stat:e.data.stat,phase:e.data.phase})),distinctSlots:Object.keys(spend).length};
}
