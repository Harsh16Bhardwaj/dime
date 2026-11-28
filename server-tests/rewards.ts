import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store';
import {Matches} from '../server/matches';
import {createMarketProfile,forgeLevel} from '../src/domain/economy';
import {applyCohort} from '../server/cohorts';
import {initPhysics3D} from '../src/engine/physics3d';
import {botInput} from '../src/engine/bots';
const store=new Store(process.env.DATABASE_URL!);
test('real engine settlement pays once, preserves ledger and excludes forfeit XP',async()=>{
 const id=randomUUID(),name='qa_reward_'+id.slice(0,6),matches=new Matches(store);await initPhysics3D();
 try{
  const p=applyCohort(createMarketProfile(id,name,new Date().toISOString()),{version:'market-v2',roster:'balanced',economy:'standard',source:'preview',focus:'balanced'});
  await store.transaction(async()=>{await store.run('INSERT INTO dime.users VALUES(?,?,?,?,?)',id,name,name+'@example.test','no-login-synthetic-fixture',new Date().toISOString());await store.run('INSERT INTO dime.profiles(user_id,data) VALUES(?,?)',id,JSON.stringify(p));});
  await matches.start([id],'offline','classic','raider');const room=matches.active(id)!;room.start=0; // Accelerated genuine engine ticks; explicitly synthetic test traffic.
  for(let n=0;n<5500&&!room.finishing;n++){room.inputs.set(id,{seq:n,at:Date.now(),input:botInput(room.engine.snapshot(),'player',room.engine.config.seed,'raider','classic')});matches.step(room.id);}
  assert.ok(room.finishing,'Engine must reach a natural result');const until=Date.now()+20000;while(matches.active(id)&&Date.now()<until)await new Promise(r=>setTimeout(r,30));assert.ok(!matches.active(id));
  const after=await store.profile(id),record=after.matches[room.id];assert.ok(record?.completed);assert.notEqual(record.completed.reason,'disconnect');const expected=record.completed.winnerId==='player'?90:60;assert.equal(after.balance,700+expected);assert.equal(after.ledger.at(-1)?.delta,expected);assert.equal(after.ledger.reduce((n,t)=>n+t.delta,0),after.balance);assert.ok(forgeLevel(after).xp>=20);
  await matches.finish(room,record.completed);assert.equal((await store.profile(id)).balance,after.balance);
  await matches.start([id],'offline','blast');const abandoned=matches.active(id)!;await matches.command(id,{type:'leave'});const final=await store.profile(id);assert.equal(final.balance,after.balance);assert.equal(forgeLevel(final).xp,forgeLevel(after).xp);assert.equal(final.matches[abandoned.id].reward,0);
 }finally{matches.close();await store.transaction(async()=>{await store.run('DELETE FROM dime.telemetry WHERE user_id=?',id);await store.run('DELETE FROM dime.matches WHERE players::jsonb @> ?::jsonb',JSON.stringify([id]));await store.run('DELETE FROM dime.profiles WHERE user_id=?',id);await store.run('DELETE FROM dime.users WHERE id=?',id);});await store.close();}
});
