import {test,expect} from '@playwright/test';
test('menu, workshop route, heat feedback and pause exit are discoverable',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/#home');
 await expect(page.locator('.menu-play')).toContainText('ENTER ARENA');await page.waitForTimeout(1800);await page.screenshot({path:'docs/measurements/ux-menu.png'});
 await page.locator('.menu-option').click();await page.locator('.family-selector').getByRole('button',{name:'VECTOR',exact:true}).click();await page.getByRole('button',{name:'SAVE BUILD',exact:true}).click();
 for(const size of [{width:1440,height:900},{width:390,height:844},{width:390,height:568},{width:844,height:390}]){
  await page.setViewportSize(size);const play=page.getByRole('button',{name:'TO ARENA',exact:true});await expect(play).toBeVisible();const b=(await play.boundingBox())!;expect(b.y+b.height).toBeLessThan(size.height);expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight&&document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 await page.setViewportSize({width:1440,height:900});await page.screenshot({path:'docs/measurements/ux-workshop.png'});
 await page.getByRole('button',{name:'TO ARENA',exact:true}).click();await page.getByRole('button',{name:/Starting Bowl/}).click();await page.getByRole('button',{name:/Practice.*Saved blueprint/}).click();await expect(page.getByLabel('Player integrity',{exact:true})).toBeVisible();await page.waitForTimeout(4000);
 await page.keyboard.down('KeyD');await page.waitForTimeout(800);await page.keyboard.up('KeyD');await page.keyboard.down('KeyA');await page.waitForTimeout(800);await page.keyboard.up('KeyA');
 expect(Number(await page.getByLabel('Player heat',{exact:true}).getAttribute('aria-valuenow'))).toBeGreaterThan(0);
 await page.screenshot({path:'docs/measurements/ux-heat.png'});await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'Resume match',exact:true})).toBeVisible();await page.getByRole('button',{name:'Return to Arena',exact:true}).click();await expect(page.getByRole('button',{name:/Practice.*Saved blueprint/})).toBeVisible();expect(errors).toEqual([]);
});
