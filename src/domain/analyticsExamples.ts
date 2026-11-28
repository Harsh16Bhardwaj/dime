import {addEvent,claimAd,closeAd,completeCareer,newExperience,exposeMarket,recordCommerce,FOCUS,POLICIES} from './experiments';

/** Illustrative event fixtures only. Never written to storage or sent to Flagsmith. */
export function analyticsExamples(now:number){
  return Array.from({length:12},(_,i)=>{
    const start=now-(i<9?72:6)*3600000;
    const at=(hours:number)=>new Date(start+hours*3600000).toISOString();
    const s=newExperience('example-'+i,{focus:FOCUS[i%3],adPolicy:POLICIES[i%4],adsEnabled:true,source:'preview'},at(0));
    s.traffic='synthetic';
    addEvent(s,'session:one','session_started',{sessionId:'one'},at(0));
    if(i%4!==0)exposeMarket(s,at(0.1));
    if(i%2===0)recordCommerce(s,'initial','part-purchased',{partId:'fang',slot:'ring',credits:120},at(0.2));
    for(let m=1;m<=(i%5===0?1:3);m++){
      addEvent(s,'start:'+m,'match_started',{matchId:'m'+m,sessionId:'one'},at(m-0.1));
      completeCareer(s,'m'+m,{fixture:true,result:{winnerId:'player',reason:'spin-out',tick:3600},maxRpm:8000,chargeUsed:3.5},at(m));
    }
    if(s.completed.length>=2&&i%3!==1){
      recordCommerce(s,'later','part-purchased',{partId:'orbit',slot:'disc',credits:130},at(3.1));
      if(i%2)recordCommerce(s,'diverse','part-purchased',{partId:'rush',slot:'tip',credits:100},at(3.2));
      recordCommerce(s,'upgrade','stat-upgraded',{partId:'orbit',stat:'defense',level:2,credits:40},at(3.3));
    }
    const t={matchId:'m3',winnerId:'player',sessionId:'one',kind:s.assignment.adPolicy==='menu_return'?'menu_return' as const:'post_match' as const};
    if(claimAd(s,t,true,at(3.4)))closeAd(s,'m3',i%2?'dismissed':'cancelled',at(3.41));
    if(i%2===0&&s.completed.length>=3)addEvent(s,'next','match_started',{matchId:'m4',sessionId:'one'},at(4));
    if(i<9&&i%3!==0)addEvent(s,'session:two','session_started',{sessionId:'two'},at(25));
    return s;
  });
}
