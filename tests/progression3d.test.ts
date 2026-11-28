import {expect,it} from 'vitest';
import {applyEconomyOperation,createLocalProfile,ownedBuild,upgradePreview,forgeLevel} from '../src/domain/economy';
import {deriveBuild} from '../src/domain/build';
import {familyBuild,FAMILIES,upgradeBonus,baseBudget} from '../src/domain/families';
import {SLOTS,STATS,CATALOGUE_VERSION} from '../src/domain/catalogue';
import {TUNING} from '../src/engine/tuning';
const at='2026-11-28T10:00:00Z';
it('matches the authored eight family ratings and allocates exactly ten upgrade points per stat',()=>{
 for(const f of FAMILIES){const b=familyBuild(f.id),d=deriveBuild(b);for(const stat of STATS)expect(d.ratings[stat]).toBeCloseTo(f.stats[stat],8);expect(baseBudget(b)).toBe(f.budget);}
 for(const stat of STATS)expect(SLOTS.reduce((n,slot)=>n+upgradeBonus(slot,stat,10),0)).toBeCloseTo(10,8);
});
it('claims one starter without another cash grant, preserves legacy inventory, and enforces Forge gates',()=>{
 const p=createLocalProfile('p','Player',at),claimed=applyEconomyOperation(p,{type:'claim-family',family:'razor'},'starter',at).profile;
 expect(claimed.balance).toBe(300);expect(claimed.inventory.pulse).toEqual(p.inventory.pulse);expect(ownedBuild(claimed)).toEqual(familyBuild('razor'));
 expect(()=>applyEconomyOperation(claimed,{type:'claim-family',family:'gyro'},'again',at)).toThrow('already');
 expect(applyEconomyOperation(claimed,{type:'claim-family',family:'razor'},'starter',at).duplicate).toBe(true);
 const before=deriveBuild(ownedBuild(claimed));expect(upgradePreview(claimed,'razor-ring','attack').cost).toBe(30);
 const upgraded=applyEconomyOperation(claimed,{type:'upgrade',partId:'razor-ring',stat:'attack'},'upgrade',at).profile;
 const after=deriveBuild(ownedBuild(upgraded));for(const stat of STATS)expect(after.ratings[stat]-before.ratings[stat]).toBeCloseTo(stat==='attack'?1.8:0,8);
 expect(()=>upgradePreview(upgraded,'razor-ring','attack')).toThrow('Forge');expect(()=>applyEconomyOperation(claimed,{type:'purchase',partId:'vector-tip'},'locked',at)).toThrow('Forge');
 expect(()=>applyEconomyOperation(claimed,{type:'mastery',partId:'razor-core'},'mastery',at)).toThrow('Forge');
});
it('awards one modern result receipt with XP and daily bonus, and never rewards a retry twice',()=>{
 let p=createLocalProfile('p','Player',at);const config={engineVersion:'3d-1' as const,seed:7,catalogueVersion:CATALOGUE_VERSION,tuningVersion:TUNING.version,builds:[ownedBuild(p),familyBuild('gyro')]};
 p=applyEconomyOperation(p,{type:'register-match',matchId:'m',mode:'career',config},'reg',at).profile;
 const result={winnerId:'player',reason:'burst' as const,tick:1200};p=applyEconomyOperation(p,{type:'reward',matchId:'m',result},'reward',at).profile;
 expect(p.balance).toBe(420);expect(forgeLevel(p).xp).toBe(30);expect(applyEconomyOperation(p,{type:'reward',matchId:'m',result},'other-retry',at).profile).toEqual(p);
});
