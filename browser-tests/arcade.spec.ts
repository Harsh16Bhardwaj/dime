import {test,expect} from '@playwright/test';
test('local owner sandbox and arena exits remain accessible',async({page})=>{
 await page.goto('/#home');await expect(page.locator('.profile-chip')).toContainText('∞');
 await page.goto('/#workshop');await page.locator('.family-selector').getByRole('button',{name:'VECTOR',exact:true}).click();await page.getByRole('button',{name:'SAVE BUILD',exact:true}).click();
 await page.goto('/#arena');await page.getByRole('button',{name:/Starting Bowl/}).click();await page.getByRole('button',{name:/Duel.*Earn credits/}).click();
 await expect(page.getByLabel('Player integrity',{exact:true})).toBeVisible();await page.waitForTimeout(4500);await page.locator('.arena-exit').click();await expect(page.getByRole('dialog',{name:'Leave match'})).toBeVisible();await page.getByRole('button',{name:'Leave match',exact:true}).click();await expect(page.getByRole('button',{name:/Duel.*Earn credits/})).toBeVisible();
 // Verify failed career registration recovers through its single-action error dialog.
 await page.evaluate(async()=>{const id=localStorage.getItem('spinforge-active-profile-v1')!;await new Promise<void>((resolve,reject)=>{const q=indexedDB.open('spinforge-local-v1',1);q.onsuccess=()=>{const db=q.result,tx=db.transaction('profiles','readwrite'),store=tx.objectStore('profiles'),get=store.get(id);get.onsuccess=()=>{const p=get.result;delete p.inventory['vector-core'];store.put(p);};tx.oncomplete=()=>{db.close();window.dispatchEvent(new Event('spinforge-profile-updated'));resolve();};tx.onerror=()=>reject(tx.error);};});});
 await page.waitForTimeout(200);await page.getByRole('button',{name:/Duel.*Earn credits/}).click();const dialog=page.getByRole('alertdialog',{name:'Unable to launch'});await expect(dialog).toBeVisible();await expect(dialog.getByRole('button')).toHaveCount(1);await dialog.getByRole('button',{name:'Okay'}).click();await expect(page.getByRole('button',{name:/Duel.*Earn credits/})).toBeVisible();
});
