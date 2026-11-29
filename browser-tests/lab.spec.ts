import { test, expect } from "@playwright/test";
import { readFileSync, existsSync } from "node:fs";
test("public lab presents native provider evidence and has no scroll", async ({
  page,
}) => {
  await page.goto("/#lab");
  await expect(page.locator(".account-loading")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "SHOP ENTRY", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("COMPUTED", { exact: true })).toBeVisible();
  await page.screenshot({ path: "docs/measurements/lab-native-desktop.png" });
  for (const size of [
    { width: 1366, height: 768 },
    { width: 390, height: 844 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(size);
    for (const tab of [
      "NATIVE",
      "RESULTS",
      "AGENTS",
      "FLAGS",
      "RUNS",
      "METHOD",
    ]) {
      await page.getByRole("button", { name: tab, exact: true }).click();
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollHeight <= innerHeight &&
            document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await page.getByRole("button", { name: "NATIVE", exact: true }).click();
    await page.screenshot({
      path: "docs/measurements/lab-" + size.width + ".png",
    });
  }
});
test("operator access is private and real flag changes can be restored", async ({
  page,
}) => {
  await page.goto("/#lab");
  await expect(page.locator(".account-loading")).toHaveCount(0);
  const denied = await page.request.get("/api/ops/flags");
  expect(denied.status()).toBe(401);
  test.skip(
    !existsSync(".data/operator-access.json"),
    "Private operator fixture is configured only on the demo machine",
  );
  const c = JSON.parse(readFileSync(".data/operator-access.json", "utf8"));
  await page.getByRole("button", { name: "OPERATOR", exact: true }).click();
  await page.getByLabel("Username or email").fill(c.username);
  await page.getByLabel("Password", { exact: true }).fill(c.password);
  await page.getByRole("button", { name: "SIGN IN", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "RUN", exact: true }),
  ).toBeVisible({ timeout: 20000 });
  const response = await page.request.get("/api/ops/flags");
  expect(response.ok()).toBe(true);
  const before = (await response.json()).flags.find(
    (f: { name: string }) => f.name === "dime_demo_probe",
  );
  const apply = async (
    flag: { enabled: boolean; fingerprint: string },
    enabled: boolean,
  ) => {
    const r = await page.request.post("/api/ops/flags", {
      headers: { Origin: new URL(page.url()).origin },
      data: {
        operationId: crypto.randomUUID(),
        reason: "Automated submission demo probe verification",
        change: {
          name: "dime_demo_probe",
          expected: flag.fingerprint,
          enabled,
        },
      },
    });
    expect(r.ok(), await r.text()).toBe(true);
    return (await r.json()).after;
  };
  let after;
  try {
    after = await apply(before, !before.enabled);
    expect(after.enabled).toBe(!before.enabled);
  } finally {
    if (after) await apply(after, before.enabled);
  }
  const run = await page.request.post("/api/ops/runs", {
    headers: { Origin: new URL(page.url()).origin },
    data: {
      params: { seed: 299, size: 24, scenario: "neutral", mockAds: false },
    },
  });
  expect(run.ok(), await run.text()).toBe(true);
  const saved = await run.json();
  expect(saved.report.totals.agents).toBe(24);
  expect(saved.report.integrity.liveAssignments).toBe(24);
  expect((await page.request.get("/api/ops/run?id=" + saved.id)).ok()).toBe(
    true,
  );
  await page.getByRole("button", { name: "FLAGS", exact: true }).click();
  await expect(
    page.getByText("SERVER VERIFIED", { exact: true }),
  ).toBeVisible();
});
test("native sandbox reuses market, records a provider exposure and can exit", async ({
  page,
}) => {
  await page.goto("/#lab");
  await expect(page.locator(".account-loading")).toHaveCount(0);
  await page.getByRole("button", { name: "TRY SHOP", exact: true }).click();
  await expect(page.locator(".native-sandbox .market-showroom")).toBeVisible({
    timeout: 25000,
  });
  await expect(page.locator(".native-sandbox")).toContainText(
    "LOCAL WALLET ONLY",
  );
  const conversion = page.waitForResponse(
    (r) =>
      r.url().includes("events.api.flagsmith.com") &&
      Boolean(r.request().postData()?.includes("dime_native_purchase")),
    { timeout: 20000 },
  );
  await page
    .locator(".native-sandbox")
    .getByRole("button", { name: "BUY", exact: true })
    .click();
  expect((await conversion).status()).toBe(202);
  await expect(page.locator(".native-sandbox>header")).not.toContainText(
    "700 CR",
  );
  await page.screenshot({ path: "docs/measurements/native-sandbox.png" });
  await page
    .locator(".native-sandbox")
    .getByRole("button", { name: "CLOSE", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "SHOP ENTRY", exact: true }),
  ).toBeVisible();
});
