import {useCallback,useEffect,useRef,useState} from 'react';
import {PARTS} from '../domain/catalogue';
import type {EconomyEvent} from '../domain/economy';
import {addEvent,claimAd,closeAd,completeCareer,exposeMarket,previewAssignment,recordCommerce,type AdClaim,type ExperienceConfig,type ExperienceState,type Transition} from '../domain/experiments';
import {connectFlags} from './flags';
import {experienceSession,updateExperience} from './experienceStore';
export function useExperience(profileId:string|undefined,priorCompleted:string[]=[]){
 const [state,setState]=useState<ExperienceState|null>(null),[adsEnabled,setAdsEnabled]=useState(false),[error,setError]=useState(''),[provider,setProvider]=useState<ExperienceConfig['source']|'loading'>('loading');
 const configs=useRef(new Map<string,ExperienceConfig>()),owner=useRef(profileId);owner.current=profileId;
 const session=useRef(experienceSession());
 const apply=useCallback(async(id:string,fn:(s:ExperienceState)=>void)=>{try{const next=await updateExperience(id,configs.current.get(id)??previewAssignment(id),fn);if(owner.current===id)setState(next);return next;}catch(e){if(owner.current===id)setError(String(e));throw e;}},[]);
 useEffect(()=>{let cancelled=false,dispose=()=>{};setState(null);setAdsEnabled(false);setProvider('loading');if(!profileId)return;
 void connectFlags(profileId,v=>{if(!cancelled)setAdsEnabled(v);}).then(async c=>{if(cancelled){c.dispose();return;}dispose=c.dispose;setProvider(c.config.source);configs.current.set(profileId,c.config);await apply(profileId,s=>{
  if(priorCompleted.length&&s.events.every(e=>e.type==='experiment_assigned')){
   s.completed=[...new Set(priorCompleted)];addEvent(s,'legacy:progress','legacy_progress_imported',{completedMatches:priorCompleted.length,excludeFromNewPlayerCohorts:true},new Date().toISOString());
  }
  addEvent(s,'session:'+session.current,'session_started',{sessionId:session.current},new Date().toISOString());
  for(const claim of Object.values(s.claims))if(claim.sessionId===session.current&&claim.status==='shown')closeAd(s,claim.matchId,'abandoned',new Date().toISOString());
 });}).catch(e=>{if(!cancelled)setError(String(e));});return()=>{cancelled=true;dispose();};
 },[profileId,apply]);
 const expose=useCallback(()=>profileId?apply(profileId,s=>exposeMarket(s,new Date().toISOString())):Promise.resolve(null),[profileId,apply]);
 const commerce=useCallback((id:string,event:EconomyEvent)=>apply(id,s=>recordCommerce(s,event.id,event.type,{partId:event.partId,slot:event.partId?PARTS[event.partId]?.slot:undefined,stat:event.stat,level:event.level,credits:event.credits,build:event.build},event.at)),[apply]);
 const started=useCallback((id:string,matchId:string)=>apply(id,s=>addEvent(s,'started:'+matchId,'match_started',{matchId,sessionId:session.current},new Date().toISOString())),[apply]);
 const completed=useCallback((id:string,matchId:string,data:Record<string,unknown>)=>apply(id,s=>completeCareer(s,matchId,data,new Date().toISOString())),[apply]);
 const transition=useCallback(async(t:Omit<Transition,'sessionId'>):Promise<AdClaim|null>=>{if(!profileId||!state)return null;let claim:AdClaim|null=null;await apply(profileId,s=>{claim=claimAd(s,{...t,sessionId:session.current},adsEnabled,new Date().toISOString());});return claim;},[profileId,state,apply,adsEnabled]);
 const close=useCallback((matchId:string,status:'dismissed'|'cancelled'|'abandoned')=>profileId?apply(profileId,s=>closeAd(s,matchId,status,new Date().toISOString())):Promise.resolve(null),[profileId,apply]);
 return {state:state?.id===profileId?state:null,provider,adsEnabled,error,expose,commerce,started,completed,transition,close};
}
