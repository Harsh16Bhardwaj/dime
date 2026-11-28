import {expect,it} from 'vitest';
import {buildAnalytics,MOCK_CPM_USD,type AnalyticsFilter} from '../src/domain/analytics';
import {analyticsExamples} from '../src/domain/analyticsExamples';
import {addEvent,claimAd,closeAd,completeCareer,exposeMarket,newExperience,recordCommerce} from '../src/domain/experiments';
const origin=Date.parse('2026-11-24T12:00:00Z'),hour=3600000,at=(h:number)=>new Date(origin+h*hour).toISOString();
const config={focus:'ring_first' as const,adPolicy:'post_match' as const,adsEnabled:true,source:'flagsmith' as const};
const filter:AnalyticsFilter={now:origin+72*hour,traffic:'recorded',source:'all',population:'assigned'};
it('keeps assigned and exposed denominators distinct and removes legacy/new-player contamination',()=>{
 const exposed=newExperience('a',config,at(0)),unexposed=newExperience('b',config,at(0)),legacy=newExperience('c',config,at(0));exposeMarket(exposed,at(1));addEvent(legacy,'legacy','legacy_progress_imported',{},at(0));
 const report=buildAnalytics([exposed,unexposed,legacy],filter);expect(report.profiles).toBe(3);expect(report.excludedLegacy).toBe(1);expect(report.onboarding[0]).toMatchObject({assigned:2,exposed:1,selected:2});
 expect(buildAnalytics([exposed,unexposed,legacy],{...filter,population:'exposed'}).onboarding[0].selected).toBe(1);
});
it('counts D1 only after a full 48h window, with inclusive 24h and exclusive 48h return bounds',()=>{
 const a=newExperience('a',config,at(0)),b=newExperience('b',config,at(0)),young=newExperience('c',config,at(60));
 addEvent(a,'s2','session_started',{sessionId:'two'},at(24));addEvent(b,'s2','session_started',{sessionId:'two'},at(48));
 const r=buildAnalytics([a,b,young],filter).onboarding[0];expect(r.d1).toEqual({mature:2,returned:1,immature:1});
 expect(buildAnalytics([young],filter).onboarding[0].d1.mature).toBe(0);
});
it('separates optional initial purchases and aggregates later slot, spend, upgrades and buyer diversity',()=>{
 const s=newExperience('a',config,at(0));recordCommerce(s,'initial','part-purchased',{slot:'ring',credits:120},at(0.2));
 completeCareer(s,'m1',{},at(1));completeCareer(s,'m2',{},at(2));recordCommerce(s,'later','part-purchased',{slot:'disc',credits:130},at(3));recordCommerce(s,'later2','part-purchased',{slot:'tip',credits:100},at(4));recordCommerce(s,'up','stat-upgraded',{stat:'defense',level:2},at(5));
 s.events.push(structuredClone(s.events.at(-2)!));
 const r=buildAnalytics([s],filter).onboarding[0];expect(r).toMatchObject({initialPurchases:1,purchases:2,laterBuyers:1,completedTwo:1,firstSlots:{disc:1,ring:0},spend:{disc:130,tip:100,ring:0},upgrades:{defense:1},diversity:{sum:2,denominator:1,mean:2}});
});
it('uses boundary-specific continuation and preserves ad cancellation without double impressions',()=>{
 const s=newExperience('a',config,at(0));for(let i=1;i<=3;i++)completeCareer(s,'m'+i,{result:{winnerId:'player',tick:3600,reason:'spin-out'}},at(i));
 claimAd(s,{matchId:'m3',winnerId:'player',kind:'post_match',sessionId:'one'},true,at(3.1));closeAd(s,'m3','cancelled',at(3.2));
 addEvent(s,'next','match_started',{matchId:'m4',sessionId:'one'},at(4));addEvent(s,'s2','session_started',{sessionId:'two'},at(25));
 s.events.push(structuredClone(s.events.find(e=>e.type==='ad_impression')!));
 const r=buildAnalytics([s],{...filter,population:'exposed'}).ads[3];expect(r).toMatchObject({impressions:1,cancelled:1,simulatedUsd:MOCK_CPM_USD/1000,continuation:{eligible:1,nextMatch:1,nextSession:1}});
});
it('separates synthetic fixtures from recorded play independently of live provider source',()=>{
 const real=newExperience('a',config,at(0)),test=newExperience('b',config,at(0));test.traffic='synthetic';
 expect(buildAnalytics([real,test],filter).profiles).toBe(1);expect(buildAnalytics([real,test],{...filter,traffic:'synthetic'}).profiles).toBe(1);
 const inferred=newExperience('c',config,at(0));completeCareer(inferred,'m',{fixture:true},at(1));expect(buildAnalytics([inferred],filter).profiles).toBe(0);
});
it('filters assignment sources, future/invalid events and repeated profile/event IDs',()=>{
 const s=newExperience('a',config,at(0));addEvent(s,'future','part-purchased',{slot:'ring'},at(100));addEvent(s,'bad','match_completed',{},'invalid');
 const report=buildAnalytics([s,s],filter);expect(report.profiles).toBe(1);expect(report.events).toHaveLength(2);expect(report.matches).toHaveLength(0);
 expect(buildAnalytics([s],{...filter,source:'preview'}).profiles).toBe(0);
});
it('keeps an empty scope empty and examples isolated, deterministic and explicitly synthetic',()=>{
 const empty=buildAnalytics([],filter);expect(empty.profiles).toBe(0);expect(empty.onboarding[0].diversity.mean).toBeNull();expect(empty.ads.every(r=>r.simulatedUsd===0)).toBe(true);
 const examples=analyticsExamples(filter.now);expect(examples).toEqual(analyticsExamples(filter.now));expect(examples).toHaveLength(12);expect(buildAnalytics(examples,filter).profiles).toBe(0);expect(buildAnalytics(examples,{...filter,traffic:'synthetic',source:'preview'}).profiles).toBe(12);
});
