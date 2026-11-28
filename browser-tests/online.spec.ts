import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store';
import type {LocalProfile} from '../src/domain/economy';
test('account, garage, market and two-player arena work end to end',async({browser})=>{
 test.setTimeout(150000);const contexts=await Promise.all([browser.newContext(),browser.newContext()]);const pages=await Promise.all(contexts.map(c=>c.newPage()));const ids:string[]=[];const errors:string[]=[];pages.forEach(p=>p.on('pageerror',e=>errors.push(e.message)));
 try{
  const [a,b]=pages;await a.goto('/');await a.getByRole('button',{name:/SIGN IN/}).click();await a.getByRole('button',{name:'CREATE ACCOUNT',exact:true}).click();
  const name='ui_'+randomUUID().replaceAll('-','').slice(0,12);await a.getByLabel('Username',{exact:true}).fill(name);await a.getByLabel('Email',{exact:true}).fill(name+'@example.test');await a.getByLabel('Password',{exact:true}).fill('Test_password_483!');await a.getByRole('button',{name:'CREATE ACCOUNT',exact:true}).first().click();await expect(a.getByRole('dialog',{name:'Account',exact:true})).toHaveCount(0,{timeout:20000});
  const me=await (await a.request.get('/api/me')).json();ids.push(me.user.id);expect(Object.keys(me.profile.inventory)).toHaveLength(15);
  await a.locator('.game-nav').getByRole('link',{name:'Workshop',exact:true}).click();await a.getByRole('button',{name:'Next blade',exact:true}).click();await a.getByRole('button',{name:'SAVE',exact:true}).click();await expect(a.getByRole('button',{name:'SAVED',exact:true})).toBeVisible();
  const saved=await (await a.request.get('/api/me')).json();expect(saved.profile.equipped.ring).not.toBe(me.profile.equipped.ring);
  await a.locator('.game-nav').getByRole('link',{name:'Market',exact:true}).click();await expect(a.locator('.market-showroom')).toBeVisible({timeout:15000});const profile=me.profile as LocalProfile;const target=profile.inventory['needle-core']?'razor':'needle';for(let i=0;i<8&&await a.locator('.forge-blade-name h2').innerText()!==target.toUpperCase();i++)await a.getByRole('button',{name:'Next market blade'}).click();
  await a.getByRole('button',{name:'BUY',exact:true}).click();await expect(a.getByRole('button',{name:'EQUIP',exact:true})).toBeEnabled();const purchased=await (await a.request.get('/api/me')).json();expect(purchased.profile.balance).toBe(0);
  await a.screenshot({path:'docs/measurements/online-market.png'});
  const second='ui_'+randomUUID().replaceAll('-','').slice(0,12);await b.goto('/');const registered=await b.request.post('/api/register',{headers:{Origin:'http://127.0.0.1:5183'},data:{username:second,email:second+'@example.test',password:'Test_password_483!'}});expect(registered.status()).toBe(201);const secondData=await registered.json();ids.push(secondData.user.id);await b.reload();
  await a.getByRole('button',{name:'FRIENDS',exact:true}).click();await a.getByLabel('Friend username').fill(second);await a.getByRole('button',{name:'ADD',exact:true}).click();await expect(a.locator('.friend-list')).toContainText(second);await a.getByRole('button',{name:'Close friends'}).click();
  await b.getByRole('button',{name:'FRIENDS',exact:true}).click();await b.getByRole('button',{name:'ACCEPT',exact:true}).click();await b.getByRole('button',{name:'Close friends'}).click();
  for(const p of pages){await p.locator('.game-nav').getByRole('link',{name:'Arena',exact:true}).click();await p.getByRole('button',{name:'IRON BOWL',exact:true}).click();}
  await a.getByRole('button',{name:'Online',exact:true}).click();await expect(a.getByRole('heading',{name:'FINDING RIVAL'})).toBeVisible();await b.getByRole('button',{name:'Online',exact:true}).click();for(const p of pages)await expect(p.locator('.network-stage')).toBeVisible({timeout:20000});
  await a.screenshot({path:'docs/measurements/online-arena.png'});expect(await a.evaluate(()=>document.documentElement.scrollHeight<=innerHeight&&document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await a.getByRole('button',{name:'EXIT',exact:true}).click();await a.getByRole('button',{name:'LEAVE',exact:true}).click();await expect(b.getByRole('heading',{name:'VICTORY',exact:true})).toBeVisible({timeout:15000});await b.getByRole('button',{name:'ARENA',exact:true}).click();await expect(b.locator('.network-stage')).toHaveCount(0);
  await b.locator('.game-nav').getByRole('link',{name:'Results',exact:true}).click();await expect(b.getByRole('heading',{name:'VICTORY',exact:true})).toBeVisible();
  await a.getByRole('button',{name:new RegExp(name,'i')}).click();await a.getByRole('button',{name:'WALLET',exact:true}).click();await expect(a.locator('.wallet-entries')).toContainText('PURCHASE');
  await a.setViewportSize({width:390,height:844});await a.screenshot({path:'docs/measurements/online-wallet-mobile.png'});const bounds=await a.getByRole('dialog',{name:'Account',exact:true}).boundingBox();expect(bounds!.y).toBeGreaterThanOrEqual(0);expect(bounds!.y+bounds!.height).toBeLessThanOrEqual(844);await a.getByRole('button',{name:'Close account'}).click();
  expect(errors).toEqual([]);
 }finally{
  await Promise.all(contexts.map(c=>c.close()));if(process.env.DATABASE_URL){await new Promise(r=>setTimeout(r,5500));const store=new Store(process.env.DATABASE_URL);try{for(const id of ids)await store.transaction(async()=>{await store.run('DELETE FROM dime.telemetry WHERE user_id=?',id);await store.run('DELETE FROM dime.sessions WHERE user_id=?',id);await store.run('DELETE FROM dime.friendships WHERE sender=? OR recipient=?',id,id);await store.run('DELETE FROM dime.matches WHERE players::jsonb @> ?::jsonb',JSON.stringify([id]));await store.run('DELETE FROM dime.profiles WHERE user_id=?',id);await store.run('DELETE FROM dime.users WHERE id=?',id);});}finally{await store.close();}}
 }
});
