import {expect,it,vi} from 'vitest';
import {addEvent,adEligible,claimAd,closeAd,completeCareer,exposeMarket,newExperience,previewAssignment,purchaseMetrics,recordCommerce,safeConfig,POLICIES,type ExperienceConfig} from '../src/domain/experiments';
import {createLocalProfile} from '../src/domain/economy';
import {connectFlags} from '../src/services/flags';
const at='2026-11-27T16:00:00.000Z';
const config:ExperienceConfig={focus:'ring_first',adPolicy:'post_match',adsEnabled:true,source:'preview'};
const mature=()=>{const s=newExperience('p',config,at);for(let i=1;i<=3;i++)completeCareer(s,'m'+i,{winnerId:'player'},at);return s;};
it('assigns all three focus and four ad variants stably and independently over preview identities',()=>{
 const values=Array.from({length:200},(_,i)=>previewAssignment('test-'+i));expect(new Set(values.map(v=>v.focus)).size).toBe(3);expect(new Set(values.map(v=>v.adPolicy)).size).toBe(4);
 expect(previewAssignment('same')).toEqual(previewAssignment('same'));expect(values.every(v=>!v.adsEnabled&&v.source==='preview')).toBe(true);
});
it('grants identical starter access/credits regardless of variant and tracks real exposure once',()=>{
 const profiles=['ring_first','disc_first','balanced'].map((_,i)=>createLocalProfile('p'+i,'Player',at));
 for(const p of profiles){expect(p.balance).toBe(300);expect(Object.keys(p.inventory).sort()).toEqual(Object.keys(profiles[0].inventory).sort());}
 const s=newExperience('p',config,at);expect(s.events.filter(e=>e.type==='experiment_exposed')).toHaveLength(0);exposeMarket(s,at);exposeMarket(s,at);expect(s.events.filter(e=>e.type==='experiment_exposed')).toHaveLength(1);
 completeCareer(s,'m1',{},at);completeCareer(s,'m1',{},at);completeCareer(s,'m2',{},at);exposeMarket(s,at);
 expect(s.completed).toHaveLength(2);expect(s.events.filter(e=>e.type==='onboarding_completed')).toHaveLength(1);expect(s.events.filter(e=>e.type==='experiment_exposed')).toHaveLength(1);
});
it.each(POLICIES)('uses only the %s rule, with onboarding exclusion and no refresh duplication',policy=>{
 const s=newExperience('p',{...config,adPolicy:policy},at),t={matchId:'m1',winnerId:'player',sessionId:'s',kind:'post_match' as const};
 completeCareer(s,'m1',{},at);expect(claimAd(s,t,true,at)).toBeNull();completeCareer(s,'m2',{},at);expect(claimAd(s,{...t,matchId:'m2'},true,at)).toBeNull();completeCareer(s,'m3',{},at);
 const third={...t,matchId:'m3'};expect(adEligible(s,third,true)).toBe(policy==='post_match'||policy==='post_win');
 expect(adEligible(s,{...third,kind:'menu_return'},true)).toBe(policy==='menu_return');
 const match=policy==='menu_return'?{...third,kind:'menu_return' as const}:third;
 const claim=claimAd(s,match,true,at);if(policy!=='none'){expect(claim).not.toBeNull();expect(claimAd(structuredClone(s),match,true,at)).toBeNull();}else expect(claim).toBeNull();
 if(policy==='post_win'){const losing=mature();losing.assignment.adPolicy='post_win';expect(adEligible(losing,{...third,winnerId:'rival'},true)).toBe(false);}
});
it('caps two impressions per session and logs a kill/close only once',()=>{
 const s=mature(),t={matchId:'m3',winnerId:'rival',sessionId:'s',kind:'post_match' as const};
 expect(claimAd(s,t,false,at)).toBeNull();expect(claimAd(s,t,true,at)).not.toBeNull();closeAd(s,'m3','cancelled',at);closeAd(s,'m3','dismissed',at);
 expect(s.events.filter(e=>e.type==='ad_cancelled')).toHaveLength(1);expect(s.events.filter(e=>e.type==='ad_dismissed')).toHaveLength(0);
 completeCareer(s,'m4',{},at);expect(claimAd(s,{...t,matchId:'m4'},true,at)).not.toBeNull();completeCareer(s,'m5',{},at);expect(claimAd(s,{...t,matchId:'m5'},true,at)).toBeNull();
 expect(claimAd(s,{...t,matchId:'m5',sessionId:'new-session'},true,at)).not.toBeNull();
});
it('separates initial spotlight purchases from subsequent behavior and records independent upgrades',()=>{
 const s=newExperience('p',config,at);recordCommerce(s,'buy1','part-purchased',{slot:'ring',credits:120},at);completeCareer(s,'m1',{},at);completeCareer(s,'m2',{},at);
 recordCommerce(s,'buy2','part-purchased',{slot:'disc',credits:130},at);recordCommerce(s,'buy2','part-purchased',{slot:'disc',credits:130},at);recordCommerce(s,'upgrade','stat-upgraded',{stat:'defense',credits:40},at);
 expect(purchaseMetrics(s)).toMatchObject({firstSubsequentSlot:'disc',subsequentPurchases:1,spendBySlot:{disc:130},distinctSlots:1,upgradeChoices:[{stat:'defense',phase:'subsequent'}]});
 addEvent(s,'same','session_started',{},at);addEvent(s,'same','session_started',{},at);expect(s.events.filter(e=>e.type==='session_started')).toHaveLength(1);
 expect(s.events.every(e=>e.onboardingVersion==='onboarding_focus_v1'&&e.adVersion==='ad_policy_v1')).toBe(true);
});
it('uses balanced/no-ad defaults for unknown provider values',()=>{expect(safeConfig({focus:'invalid',adPolicy:'both',adsEnabled:'true'},'fallback')).toEqual({focus:'balanced',adPolicy:'none',adsEnabled:false,source:'fallback'});});
it('uses the actual Flagsmith SDK with an HTTP fixture and stable identity; provider failure disables ads',async()=>{
 const flags=[{feature:{name:'onboarding_focus_v1',type:'MULTIVARIATE'},enabled:true,feature_state_value:'disc_first'},
 {feature:{name:'ad_policy_v1',type:'MULTIVARIATE'},enabled:true,feature_state_value:'post_win'},
 {feature:{name:'ads_enabled',type:'STANDARD'},enabled:true,feature_state_value:null}];
 const fetcher=vi.fn(async()=>new Response(JSON.stringify({flags,traits:[],identifier:'sdk-test-id'}),{status:200}));const kill=vi.fn();
 const c=await connectFlags('sdk-test-id',kill,'fixture-environment',fetcher as typeof fetch);
 try{expect(c.config).toMatchObject({source:'flagsmith',focus:'disc_first',adPolicy:'post_win',adsEnabled:true});expect(JSON.stringify(fetcher.mock.calls)).not.toContain('management');expect(fetcher).toHaveBeenCalled();expect(kill).toHaveBeenCalledWith(true);}finally{c.dispose();}
 const fail=await connectFlags('sdk-test-id',kill,'fixture-environment',(async()=>{throw Error('offline');}) as typeof fetch);expect(fail.config).toMatchObject({source:'fallback',focus:'balanced',adPolicy:'none',adsEnabled:false});fail.dispose();
},15000);
