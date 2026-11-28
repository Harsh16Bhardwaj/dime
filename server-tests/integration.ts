import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {WebSocket} from 'ws';
import {Store} from '../server/store';
import {bladeQuote,ownedFamilies} from '../src/domain/market';
const base=process.env.DIME_TEST_URL??('http://127.0.0.1:'+ (process.env.DIME_PORT??5184));
const store=new Store(process.env.DATABASE_URL!);
interface User {id:string;name:string;cookie:string;profile:Awaited<ReturnType<Store['profile']>>}
const users:User[]=[];const sockets:WebSocket[]=[];
async function request(path:string,body?:unknown,cookie=''){const r=await fetch(base+'/api'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',Origin:base,Cookie:cookie},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]??''};}
function socket(user:User){const ws=new WebSocket((user===users[1]&&process.env.DIME_SECOND_PORT?base.replace(/:\d+$/,':'+process.env.DIME_SECOND_PORT):base).replace('http','ws')+'/ws',{headers:{Origin:user===users[1]&&process.env.DIME_SECOND_PORT?base.replace(/:\d+$/,':'+process.env.DIME_SECOND_PORT):base,Cookie:user.cookie}});sockets.push(ws);const messages:Record<string,unknown>[]=[];ws.on('message',raw=>messages.push(JSON.parse(raw.toString())));return {ws,messages,send:(data:unknown)=>ws.send(JSON.stringify(data)),wait:async(type:string)=>{const until=Date.now()+25000;while(Date.now()<until){const error=messages.find(m=>m.type==='error');if(error)throw Error(String(error.message));const i=messages.findIndex(m=>m.type===type);if(i>=0)return messages.splice(i,1)[0];await new Promise(r=>setTimeout(r,30));}throw Error('Timed out: '+type);}};}
test('Neon account, atomic market, friends and authoritative WebSocket match',async()=>{
 try{
  assert.equal((await request('/me')).status,401);
  for(let i=0;i<2;i++){const name='qa_'+randomUUID().replaceAll('-','').slice(0,12);const r=await request('/register',{username:name,email:name+'@example.test',password:'Test_password_483!'});assert.equal(r.status,201,JSON.stringify(r.data));users.push({id:r.data.user.id,name,cookie:r.cookie,profile:r.data.profile});assert.equal(ownedFamilies(r.data.profile).length,3);assert.equal(Object.keys(r.data.profile.inventory).length,15);assert.ok([700,770].includes(r.data.profile.balance));assert.ok(r.cookie);}
  const [a,b]=users;const db=await store.user(a.id);assert.ok(db?.password.includes(':'));assert.ok(!db.password.includes('Test_password'));
  assert.equal((await request('/login',{login:a.name,password:'wrong'})).status,400);
  const login=await request('/login',{login:a.name.toUpperCase(),password:'Test_password_483!'});assert.equal(login.data.user.id,a.id);
  const quote=bladeQuote(a.profile,'needle'); // Endurance starters already own Needle: choose another affordable basic.
  const family=quote.owned?'razor':'needle';const q=bladeQuote(a.profile,family);assert.ok(q.cost<=a.profile.balance);
  const op={operation:{type:'purchase-blade',family},operationId:randomUUID()};
  const purchases=await Promise.all([request('/economy',op,a.cookie),request('/economy',op,a.cookie)]);for(const r of purchases){assert.equal(r.status,200,JSON.stringify(r.data));assert.equal(r.data.profile.balance,a.profile.balance-q.cost);assert.equal(ownedFamilies(r.data.profile).length,4);}
  const bought=purchases[0].data.profile;assert.equal(bought.ledger.reduce((n:number,t:{delta:number})=>n+t.delta,0),bought.balance);
  assert.equal((await request('/economy',{operation:{type:'reward',matchId:'forged'},operationId:randomUUID()},a.cookie)).status,400);
  const equipped=await request('/economy',{operation:{type:'equip-build',build:q.build},operationId:randomUUID()},a.cookie);assert.equal(equipped.status,200);
  assert.equal((await request('/me',undefined,login.cookie)).data.profile.equipped.ring,family+'-ring');
  assert.equal((await request('/friends',{username:b.name},a.cookie)).status,200);
  const pending=await request('/friends',undefined,b.cookie);assert.equal(pending.data.friends[0].incoming,true);
  assert.equal((await request('/friends/accept',{id:a.id},a.cookie)).status,400);
  assert.equal((await request('/friends/accept',{id:a.id},b.cookie)).status,200);
  const sa=socket(a),sb=socket(b);await Promise.all([sa.wait('connected'),sb.wait('connected')]);sa.send({type:'invite',to:b.id,arena:'foundry'});const invite=await sb.wait('invite');sb.send({type:'accept-invite',token:invite.token});const [ma,mb]=await Promise.all([sa.wait('match'),sb.wait('match')]);assert.equal(ma.id,mb.id);assert.equal(ma.seat,0);assert.equal(mb.seat,1);
  sa.send({type:'input',matchId:ma.id,seq:1,input:{x:100,z:0,discharge:false}});const snap=await sa.wait('snapshot');assert.ok((snap.snapshot as {tick:number}).tick>0);
  const during=await request('/economy',{operation:{type:'equip-build',build:q.build},operationId:randomUUID()},a.cookie);assert.equal(during.status,400);
  sa.send({type:'leave'});const finished=await sb.wait('finished');assert.equal((finished.snapshot as {result:{winnerId:string}}).result.winnerId,'rival');
  assert.equal((await request('/me',undefined,a.cookie)).data.stats.losses,1);assert.equal((await request('/me',undefined,b.cookie)).data.stats.wins,1);
  assert.equal((await request('/me',undefined,a.cookie)).data.profile.balance,bought.balance);
  assert.equal((await request('/history',undefined,b.cookie)).data.matches[0].id,ma.id);
  await sa.wait('finished');await sa.wait('idle');sb.send({type:'leave'});await sb.wait('idle');
  sa.send({type:'queue',arena:'classic'});await sa.wait('waiting');sb.send({type:'queue',arena:'classic'});const pair=await Promise.all([sa.wait('match'),sb.wait('match')]);assert.equal(pair[0].id,pair[1].id);sb.send({type:'leave'});await Promise.all([sa.wait('finished'),sb.wait('finished')]);await sb.wait('idle');sa.send({type:'leave'});await sa.wait('idle');
  sa.send({type:'offline',arena:'blast',rivalStyle:'warden'});const cpu=await sa.wait('match');assert.equal((cpu.config as {rivalStyle:string}).rivalStyle,'warden');sa.send({type:'leave'});await sa.wait('finished');
  assert.equal((await request('/logout',{},a.cookie)).status,200);assert.equal((await request('/me',undefined,a.cookie)).status,401);
 }finally{
  sockets.forEach(s=>s.close());await new Promise(r=>setTimeout(r,500));
  for(const u of users)await store.transaction(async()=>{await store.run('DELETE FROM dime.rt_presence WHERE user_id=?',u.id);await store.run('DELETE FROM dime.rt_inputs WHERE user_id=?',u.id);await store.run('DELETE FROM dime.rt_commands WHERE user_id=?',u.id);await store.run('DELETE FROM dime.telemetry WHERE user_id=?',u.id);await store.run('DELETE FROM dime.sessions WHERE user_id=?',u.id);await store.run('DELETE FROM dime.friendships WHERE sender=? OR recipient=?',u.id,u.id);await store.run('DELETE FROM dime.matches WHERE players::jsonb @> ?::jsonb',JSON.stringify([u.id]));await store.run('DELETE FROM dime.profiles WHERE user_id=?',u.id);await store.run('DELETE FROM dime.users WHERE id=?',u.id);});await store.close();
 }
});
