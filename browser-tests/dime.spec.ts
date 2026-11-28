import {expect,test} from '@playwright/test';
test('DIME saves explicitly, guards exits and stages Arena before combat',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/#home');
 await expect(page.locator('.game-logo')).toContainText('DIME');await page.waitForTimeout(800);await page.screenshot({path:'docs/measurements/dime-home.png'});
 await page.locator('.menu-art').hover();await page.waitForTimeout(600);await page.screenshot({path:'docs/measurements/dime-hero-exploded.png'});
 await page.goto('/#workshop');await page.getByLabel('Next component',{exact:true}).click();
 await expect(page.getByRole('button',{name:'SAVE BUILD',exact:true})).toBeEnabled();
 await page.locator('.game-nav').getByRole('link',{name:'Arena',exact:true}).click({force:true});await expect(page.getByRole('dialog',{name:'Unsaved build'})).toBeVisible();
 await page.getByRole('button',{name:'Stay',exact:true}).click();await page.getByRole('button',{name:'SAVE BUILD',exact:true}).click();
 const chosen=await page.locator('.carousel-choice h3').innerText();await page.reload();await expect(page.locator('.carousel-choice h3')).toHaveText(chosen);
 await page.screenshot({path:'docs/measurements/dime-workshop.png'});await page.goto('/#arena');await expect(page.getByRole('button',{name:/Starting Bowl/})).toBeVisible();await page.getByRole('button',{name:/Starting Bowl/}).click();
 await expect(page.getByRole('button',{name:/Online/})).toBeDisabled();await page.getByRole('button',{name:/Practice.*Saved blueprint/}).click();await expect(page.locator('.launch-countdown')).toHaveCount(0,{timeout:8000});
 await expect(page.getByLabel('Steering sensitivity')).toBeVisible();await expect(page.getByLabel('Launch power')).toHaveCount(0);await expect(page.getByLabel('Player integrity',{exact:true})).toBeVisible();
 await page.locator('.game-logo').click();await expect(page.getByRole('dialog',{name:'Leave match'})).toBeVisible();await page.getByRole('button',{name:'Leave match',exact:true}).click();await expect(page.locator('.menu-play')).toBeVisible();
 expect(errors).toEqual([]);
});
