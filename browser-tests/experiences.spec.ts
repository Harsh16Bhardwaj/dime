import {expect,test} from '@playwright/test';
import {writeFileSync} from 'node:fs';
test.use({actionTimeout:10000});
test.beforeEach(async({page})=>{await page.addInitScript(()=>sessionStorage.setItem('dime-test-preview','true'));});
async function profileFor(page:import('@playwright/test').Page,focus?:string,policy?:string){
 await page.waitForFunction(()=>!!localStorage.getItem('spinforge-active-profile-v1'));
 const id=await page.evaluate(async({focus,policy})=>{const ep='/src/domain/experiments.ts',rp='/src/services/repository.ts';const e=await import(ep),r=await import(rp);let id='';for(let n=0;n<2000;n++){const candidate='preview-'+(focus??'any')+'-'+(policy??'any')+'-'+n,c=e.previewAssignment(candidate);if((!focus||c.focus===focus)&&(!policy||c.adPolicy===policy)){id=candidate;break;}}if(!id)throw Error('No fixture identity');await r.newProfile('Preview '+(focus??policy),id);localStorage.setItem('spinforge-active-profile-v1',id);return id;},{focus,policy});await page.reload();await expect(page.locator('.profile-chip')).toContainText('Preview');return id;
}
async function simulatedMatches(page:import('@playwright/test').Page,id:string,count:number){
 return page.evaluate(async({id,count})=>{
  const rp='/src/services/repository.ts',xp='/src/services/experienceStore.ts',dp='/src/domain/experiments.ts',bp='/src/domain/economy.ts',cp='/src/domain/catalogue.ts',tp='/src/engine/tuning.ts',pp='/src/engine/physics.ts',botp='/src/engine/bots.ts';
  const [r,x,d,b,c,t,p,bots]=await Promise.all([import(rp),import(xp),import(dp),import(bp),import(cp),import(tp),import(pp),import(botp)]);await p.initPhysics();
  const results=[];for(let n=0;n<count;n++){
   const profile=await r.readProfile(id),matchId='simulated-fixture-'+n,config={seed:42+n,catalogueVersion:c.CATALOGUE_VERSION,tuningVersion:t.TUNING.version,builds:[b.ownedBuild(profile),c.CHALLENGER]};
   await r.transact(id,{type:'register-match',matchId,mode:'career',config},'start:'+matchId);const engine=p.createMatch(config);let s=engine.snapshot();
   while(!s.result){engine.step(1/60,{player:bots.botInput(s,'player',config.seed),rival:bots.botInput(s,'rival',config.seed)});s=engine.snapshot();}engine.dispose();
   await r.transact(id,{type:'reward',matchId,result:s.result},'reward:'+matchId);await x.updateExperience(id,d.previewAssignment(id),(v:unknown)=>d.completeCareer(v,matchId,{result:s.result,fixture:true},new Date().toISOString()));results.push(s.result);
  }return results;
 },{id,count});
}
test('three sticky onboarding previews keep equal grants, log exposure, and end spotlight after two simulated completions',async({page})=>{
 await page.goto('/#home');const samples=[];
 for(const focus of ['ring_first','disc_first','balanced']){
  const id=await profileFor(page,focus);await page.goto('/#market');await expect(page.locator('.onboarding-spotlight')).toBeVisible();
  await expect(page.locator('.slot-tabs button')).toHaveCount(5);const sample=await page.evaluate(async id=>{const p='/src/services/repository.ts',x='/src/services/experienceStore.ts';const r=await import(p),s=await import(x);return{profile:await r.readProfile(id),experience:await s.readExperience(id)};},id);
  expect(sample.profile.balance).toBe(300);expect(Object.keys(sample.profile.inventory)).toHaveLength(5);expect(sample.experience.assignment.focus).toBe(focus);
  expect(sample.experience.events.filter((e:{type:string})=>e.type==='experiment_exposed')).toHaveLength(1);await page.reload();await expect(page.locator('.onboarding-spotlight')).toBeVisible();samples.push({id,focus,balance:sample.profile.balance});
 }
 const id=samples[2].id;await page.locator('.slot-tabs').getByRole('button',{name:'Strike Ring',exact:true}).click();await page.locator('.part-cards button').filter({hasText:'Fang'}).click();await page.getByRole('button',{name:'Buy Fang · 120 credits',exact:true}).click();await expect(page.getByRole('button',{name:'Equip Fang',exact:true})).toBeVisible();
 const results=await simulatedMatches(page,id,2);await page.reload();await expect(page.locator('.onboarding-spotlight')).toHaveCount(0);
 await page.locator('.slot-tabs').getByRole('button',{name:'Weight Disc',exact:true}).click();await page.locator('.part-cards button').filter({hasText:'Orbit'}).click();await page.getByRole('button',{name:'Buy Orbit · 130 credits',exact:true}).click();await expect(page.getByRole('button',{name:'Equip Orbit',exact:true})).toBeVisible();
 const metrics=await page.evaluate(async id=>{const xp='/src/services/experienceStore.ts',dp='/src/domain/experiments.ts';const x=await import(xp),d=await import(dp);return d.purchaseMetrics(await x.readExperience(id));},id);expect(metrics.firstSubsequentSlot).toBe('disc');expect(metrics.subsequentPurchases).toBe(1);
 writeFileSync('docs/measurements/sprint6-preview.json',JSON.stringify({source:'local preview',samples,simulatedEngineFixtureResults:results,metrics,note:'Fixture matches executed through the real headless engine; not human play or live Flagsmith.'},null,2));
});
test('post-match mock ad appears only after onboarding, cancels on kill switch and does not repeat on refresh',async({page})=>{
 test.setTimeout(260000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/#home');const id=await profileFor(page,'balanced','post_match');await simulatedMatches(page,id,2);
 await page.evaluate(async()=>{const p='/src/services/flags.ts',f=await import(p);f.setPreviewAds(true);});await page.reload();await page.goto('/#arena');await page.getByRole('button',{name:/Starting Bowl/}).click();await page.getByRole('button',{name:/Duel.*Earn credits/}).click();await expect(page.locator('.launch-countdown')).toHaveCount(0,{timeout:8000});await expect(page.getByRole('dialog',{name:'Mock advertisement'})).toHaveCount(0);
 await expect(page.getByLabel('Player integrity',{exact:true})).toBeVisible();
 // Hold the real experience transaction to exercise a delayed result save.
 await page.evaluate(id=>new Promise<void>((resolve,reject)=>{const request=indexedDB.open('dime-experiences-v1',1);request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result,t=db.transaction('experiences','readwrite'),store=t.objectStore('experiences');let held=true;Object.assign(window,{releaseExperienceWrite:()=>{held=false;}});const keep=()=>{const r=store.get(id);r.onsuccess=()=>{resolve();if(held)keep();};};t.oncomplete=()=>db.close();keep();};}),id);
 await expect(page.getByRole('button',{name:/Duel.*Earn credits/})).toBeDisabled({timeout:210000});
 await expect(page.getByRole('dialog',{name:'Mock advertisement'})).toHaveCount(0);
 await page.locator('.game-logo').click();await expect(page).toHaveURL(/#arena$/);
 await page.evaluate(()=>{(window as unknown as {releaseExperienceWrite:()=>void}).releaseExperienceWrite();});
 await expect(page.getByRole('dialog',{name:'Mock advertisement'})).toBeVisible();await page.screenshot({path:'docs/measurements/sprint7-mock-ad.png'});
 await page.evaluate(async()=>{const p='/src/services/flags.ts',f=await import(p);f.setPreviewAds(false);});await expect(page.getByRole('dialog',{name:'Mock advertisement'})).toHaveCount(0);
 await page.evaluate(async()=>{const p='/src/services/flags.ts',f=await import(p);f.setPreviewAds(true);});await page.reload();await expect(page.getByRole('dialog',{name:'Mock advertisement'})).toHaveCount(0);
 const s=await page.evaluate(async id=>{const p='/src/services/experienceStore.ts',x=await import(p);return x.readExperience(id);},id);
 expect(s.completed).toHaveLength(3);expect(s.events.filter((e:{type:string})=>e.type==='ad_impression')).toHaveLength(1);expect(s.events.filter((e:{type:string})=>e.type==='ad_cancelled')).toHaveLength(1);expect(errors).toEqual([]);
 writeFileSync('docs/measurements/sprint7-preview.json',JSON.stringify({source:'local preview',simulatedWarmupMatches:2,renderedMatches:1,delayedResultBlocksNextMatch:true,impressions:1,cancelled:1,refreshRepeated:false,errors},null,2));
});
test('DIME menus and overlays fit portrait, compact portrait and landscape',async({page})=>{
 await page.goto('/#home');for(const size of [{width:1440,height:900},{width:390,height:844},{width:390,height:568},{width:844,height:390}]){await page.setViewportSize(size);for(const route of ['home','workshop','arena','market','results']){await page.goto('/#'+route);await page.waitForTimeout(120);expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight&&document.documentElement.scrollWidth<=innerWidth)).toBe(true);if(route==='workshop'){const button=page.getByRole('button',{name:'BUILD SAVED',exact:true}),box=(await button.boundingBox())!;expect(box.y+box.height).toBeLessThan(size.height-55);}}}
 await page.setViewportSize({width:390,height:844});await page.goto('/#arena');await page.getByRole('button',{name:/Starting Bowl/}).click();await page.screenshot({path:'docs/measurements/dime-modes-mobile.png'});
});
