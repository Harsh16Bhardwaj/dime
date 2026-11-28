import { test, expect } from '@playwright/test';
import { writeFileSync } from 'node:fs';
test('approved family models, saved assembly and playable 3D HUD',async({page})=>{
 test.setTimeout(90000);page.setDefaultTimeout(15000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>sessionStorage.setItem('dime-test-preview','true'));
 await page.setViewportSize({width:1440,height:900});await page.goto('/#workshop');await page.waitForTimeout(2500);
 for(const f of ['BULWARK','MONOLITH','GYRO','NEEDLE','RAZOR','HAMMER','VIPER','VECTOR']){
  await page.getByRole('group',{name:'Blade family'}).count();
  await page.locator('.family-selector').getByRole('button',{name:f,exact:true}).click();await page.waitForTimeout(180);
  await expect(page.locator('.forge-blade-name h2')).toHaveText(f);
 }
 await page.screenshot({path:'docs/measurements/dime-vector-model.png'});
 await page.getByRole('button',{name:'Explode',exact:true}).click();await page.waitForTimeout(700);await page.screenshot({path:'docs/measurements/dime-vector-exploded.png'});
 console.log('saving');await page.getByRole('button',{name:'SAVE BUILD',exact:true}).click();await expect(page.getByRole('button',{name:'BUILD SAVED',exact:true})).toBeDisabled();console.log('saved, reloading');await page.reload({waitUntil:'domcontentloaded'});console.log('reloaded');await expect(page.locator('.forge-blade-name h2')).toHaveText('VECTOR');
 console.log('arena');await page.goto('/#arena');await page.getByRole('button',{name:/Starting Bowl/}).click();await page.getByRole('button',{name:/Practice.*Saved blueprint/}).click();
 console.log('launched');await expect(page.getByLabel('Player integrity',{exact:true})).toBeVisible();await page.waitForTimeout(4500);
 await page.keyboard.down('KeyD');await page.waitForTimeout(900);await page.keyboard.up('KeyD');await page.waitForTimeout(4500);await page.keyboard.press('Space');await page.waitForTimeout(500);
 await page.screenshot({path:'docs/measurements/dime-3d-fight.png'});
 const gauges=await page.locator('[role=meter]').evaluateAll(els=>els.map(e=>({name:e.getAttribute('aria-label'),value:e.getAttribute('aria-valuenow')})));
 await page.getByRole('button',{name:'Telemetry',exact:true,includeHidden:true}).evaluate(el=>(el as HTMLButtonElement).click());const telemetry=await page.locator('[data-testid=performance-readout]').textContent();
 writeFileSync('docs/measurements/dime-3d-browser.json',JSON.stringify({errors,gauges,telemetry},null,2));expect(errors).toEqual([]);
});
