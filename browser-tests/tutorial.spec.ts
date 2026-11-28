import { test, expect } from "@playwright/test";
test("first play teaches heat and power, fits compact screens, and can be replayed", async ({
  page,
}) => {
  await page.goto("/");
  const dialog = page.getByRole("dialog", { name: "Learn DIME" });
  await expect(dialog).toBeVisible({ timeout: 20000 });
  await dialog.getByRole("button", { name: "Move →", exact: true }).click();
  await dialog.getByRole("button", { name: "NEXT", exact: true }).click();
  await dialog.getByRole("button", { name: "STRIKE", exact: true }).click();
  await dialog.getByRole("button", { name: "NEXT", exact: true }).click();
  for (let i = 0; i < 4; i++)
    await dialog.getByRole("button", { name: "DASH", exact: true }).click();
  await expect(
    dialog.getByRole("meter", { name: "Tutorial heat" }),
  ).toHaveAttribute("value", "100");
  await dialog.getByRole("button", { name: "COAST", exact: true }).click();
  await expect(
    dialog.getByRole("meter", { name: "Tutorial heat" }),
  ).toHaveAttribute("value", "80");
  await dialog.getByRole("button", { name: "NEXT", exact: true }).click();
  const core=dialog.getByRole('meter',{name:'Tutorial core'}),before=Number(await core.getAttribute('value'));await page.keyboard.press('Space');await expect(core).toHaveAttribute('value',String(before-1));await dialog.getByRole('button',{name:'RESET',exact:true}).click();
  for (const [width, height] of [
    [390, 568],
    [844, 390],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    const action = await dialog
      .getByRole("button", { name: "PRACTICE", exact: true })
      .boundingBox();
    expect(action!.y).toBeGreaterThan(0);
    expect(action!.y + action!.height).toBeLessThanOrEqual(height);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollHeight <= innerHeight,
      ),
    ).toBe(true);
  }
  await page.screenshot({ path: "docs/measurements/tutorial-power-0.10.png" });
  await dialog.getByRole("button", { name: "PRACTICE", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.practice-stage')).toBeVisible({timeout:20000});
  await page.getByRole('button',{name:'‹ ARENA / EXIT',exact:true}).click();
  const leave=page.getByRole('dialog',{name:'Leave match',exact:true});if(await leave.isVisible())await leave.getByRole('button',{name:'Leave',exact:true}).click();
  await expect(page.locator('.practice-stage')).toHaveCount(0);
  await page.reload();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "HELP", exact: true }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Close tutorial", exact: true }).click();
});
