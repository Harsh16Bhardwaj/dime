import { beforeAll, expect, it } from "vitest";
import { createMatch, initPhysics } from "../src/engine/physics";
import { STARTER, CATALOGUE_VERSION } from "../src/domain/catalogue";
import { TUNING } from "../src/engine/tuning";
import { botInput } from "../src/engine/bots";
beforeAll(initPhysics);
const config = { seed: 42, builds: [STARTER, STARTER], catalogueVersion: CATALOGUE_VERSION, tuningVersion: TUNING.version };
it("requires real buildup before Discharge, retains finite charge, and rebuilds after release", () => {
 const e=createMatch(config);
 try {
  const held={x:0,z:0,discharge:true};
  for(let n=0;n<300;n++) e.step(1/60,{player:held});
  expect(e.snapshot().blades[0].ledger.transferredJ).toBe(0);
  for(let n=0;n<65;n++) e.step(1/60,{player:held});
  const active=e.snapshot().blades[0]; expect(active.ledger.transferredJ).toBeGreaterThan(0); expect(active.chargeJ).toBeLessThan(4);
  e.step(1/60,{}); const charge=e.snapshot().blades[0].chargeJ;
  for(let n=0;n<60;n++) e.step(1/60,{player:held});
  expect(e.snapshot().blades[0].chargeJ).toBe(charge);
  expect(e.snapshot().blades[0].dischargeReady).toBeLessThan(0.2);
 }finally{e.dispose()}
});
it("orbits and coasts instead of homing on the player each tick",()=>{
 const e=createMatch(config);try{const s=e.snapshot();const moved=structuredClone(s);moved.blades[0].xM=0.8;moved.blades[0].zM=-0.7;
 expect(botInput(s,'rival',42)).toEqual(botInput(moved,'rival',42));
 s.tick=160; const coasting=botInput(s,'rival',42);expect(Math.hypot(coasting.x,coasting.z)).toBe(0);
 }finally{e.dispose()}
});
