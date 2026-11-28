import {test,expect} from '@playwright/test';
test('new stadium page, polygon fights and moving hazards render and exit cleanly',async({page})=>{
 test.setTimeout(120000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/#arena');await page.getByRole('button',{name:'Next arenas'}).click();await expect(page.getByRole('button',{name:'GRINDER BOX',exact:true})).toBeVisible();
 for(const size of [{width:1440,height:900},{width:390,height:568},{width:844,height:390}]){await page.setViewportSize(size);for(const box of await page.locator('.arena-tile,.arena-pages button').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return{top:r.top,bottom:r.bottom};}))){expect(box.top).toBeGreaterThanOrEqual(0);expect(box.bottom).toBeLessThanOrEqual(size.height);}}
 await page.setViewportSize({width:1440,height:900});await page.screenshot({path:'docs/measurements/hazard-stadiums.png'});
 for(const name of ['GRINDER BOX','FOOSBALL','BLAST PIT','CROSSFIRE']){
  await page.getByRole('button',{name,exact:true}).click();await page.getByRole('button',{name:'Practice',exact:true}).click();await expect(page.locator('.launch-countdown')).toBeVisible();await expect(page.locator('.launch-countdown')).toHaveCount(0,{timeout:15000});await page.waitForTimeout(name==='BLAST PIT'?5200:1200);await page.screenshot({path:`docs/measurements/stadium-${name.toLowerCase().replace(' ','-')}.png`});
  await page.locator('.arena-exit').click();await page.getByRole('button',{name:'Leave match',exact:true}).click();await page.getByRole('button',{name:'‹ Arenas',exact:true}).click();
 }
 expect(errors).toEqual([]);
});
