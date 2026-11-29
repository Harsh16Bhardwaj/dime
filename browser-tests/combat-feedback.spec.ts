import { test, expect } from "@playwright/test";
test("fight power cues explain availability, heat thresholds and finite uses without scroll", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("dime-tutorial-v2", "done"),
  );
  await page.goto("/#arena");
  await page.getByRole("button", { name: "IRON BOWL", exact: true }).click();
  await page.getByRole("button", { name: "Practice", exact: true }).click();
  await expect(
    page.getByLabel("Player integrity", { exact: true }),
  ).toBeVisible({ timeout: 20000 });
  await expect(page.locator(".launch-countdown")).toHaveCount(0, {
    timeout: 15000,
  });
  const power = page.getByRole("button", {
    name: "Activate power",
    exact: true,
  });
  await expect(power).toBeEnabled({ timeout: 16000 });
  await expect(page.locator(".power-readout strong")).toHaveText("TAP SPACE");
  const before = await page.locator(".power-readout span").innerText();
  await page.getByRole("button", { name: "Camera view", exact: true }).click();
  await page.keyboard.press("Space");
  await expect(page.locator(".power-readout strong")).toHaveText(
    "POWER ACTIVE",
  );
  await expect(page.locator(".power-readout span")).not.toHaveText(before);
  await expect(page.getByLabel("Player core", { exact: true })).toHaveAttribute(
    "aria-valuetext",
    /does not refill/,
  );
  await expect(page.locator(".gauge-threshold")).toHaveCount(2);
  for (const size of [
    { width: 1440, height: 900 },
    { width: 390, height: 568 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(size);
    const box = await page.locator(".power-readout").boundingBox();
    const camera = (await page
        .getByRole("button", { name: "Camera view", exact: true })
        .boundingBox())!,
      action = (await power.boundingBox())!;
    const overlaps = (a: typeof camera, b: typeof camera) =>
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y;
    expect(overlaps(camera, action)).toBe(false);
    expect(overlaps(camera, box!)).toBe(false);
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(size.height);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollHeight <= innerHeight,
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: "docs/measurements/power-feedback-0.12.png" });
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  const pause = page.getByRole("dialog", { name: "Match paused", exact: true });
  await expect(pause).toContainText("Core does not refill this round.");
  await pause.getByRole("button", { name: "ARENA", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Practice", exact: true }),
  ).toBeVisible();
});
