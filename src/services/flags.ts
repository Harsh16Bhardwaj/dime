import { previewAssignment,safeConfig,type ExperienceConfig } from '../domain/experiments';
export const previewAdsEnabled=()=>localStorage.getItem('dime-preview-ads')==='true';
export function setPreviewAds(enabled:boolean){localStorage.setItem('dime-preview-ads',String(enabled));window.dispatchEvent(new Event('dime-preview-flags'));}
export async function connectFlags(identity:string,onKill:(enabled:boolean)=>void,environmentID=(import.meta.env.DEV&&sessionStorage.getItem('dime-test-preview')==='true'?undefined:import.meta.env.VITE_FLAGSMITH_ENVIRONMENT_ID) as string|undefined,fetcher:typeof fetch=fetch):Promise<{config:ExperienceConfig;dispose:()=>void}> {
 if(!environmentID){const notify=()=>onKill(previewAdsEnabled());window.addEventListener('dime-preview-flags',notify);window.addEventListener('storage',notify);notify();return{config:previewAssignment(identity),dispose:()=>{window.removeEventListener('dime-preview-flags',notify);window.removeEventListener('storage',notify);}};}
 const {createFlagsmithInstance}=await import('@flagsmith/flagsmith');const client=createFlagsmithInstance();
 try{await client.init({environmentID,identity,cacheFlags:false,enableAnalytics:false,fetch:(url:RequestInfo|URL,init?:RequestInit)=>fetcher(url,{...init,signal:AbortSignal.timeout(5000)}),onChange:()=>onKill(client.hasFeature('ads_enabled')),onError:()=>onKill(false)});
 const config=safeConfig({focus:client.getValue('onboarding_focus_v1'),adPolicy:client.getValue('ad_policy_v1'),adsEnabled:client.hasFeature('ads_enabled')},'flagsmith');onKill(config.adsEnabled);client.startListening(3000);return{config,dispose:()=>client.stopListening()};
 }catch{client.stopListening();onKill(false);return{config:safeConfig({},'fallback'),dispose:()=>{}};}
}
