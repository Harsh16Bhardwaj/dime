/* global process,console,document,localStorage */
import { chromium } from "@playwright/test";
import { mkdirSync, renameSync } from "node:fs";
mkdirSync("public/demo", { recursive: true });
mkdirSync(".data/demo-recording", { recursive: true });
const browser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  }),
  context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: {
      dir: ".data/demo-recording",
      size: { width: 1440, height: 900 },
    },
  });
await context.addInitScript(() => {
  localStorage.setItem("dime-tutorial-v2", "done");
});
const page = await context.newPage(),
  base = process.env.DIME_TEST_URL ?? "http://127.0.0.1:5183";
const hold = (ms) => page.waitForTimeout(ms);
async function caption(text) {
  await page.evaluate((text) => {
    let e = document.querySelector("#demo-caption");
    if (!e) {
      e = document.createElement("div");
      e.id = "demo-caption";
      Object.assign(e.style, {
        position: "fixed",
        bottom: "90px",
        left: "50%",
        transform: "translateX(-50%)",
        maxWidth: "850px",
        width: "80%",
        padding: "14px 24px",
        background: "#06161bf2",
        border: "1px solid #b4bba0",
        borderRadius: "4px",
        color: "#ffebbb",
        font: "600 20px/1.4 system-ui",
        textAlign: "center",
        zIndex: "10000",
        pointerEvents: "none",
      });
      document.body.append(e);
    }
    e.textContent = text;
  }, text);
}
try {
  await page.goto(base + "/#home");
  await page.locator(".account-loading").waitFor({ state: "hidden" });
  await hold(1800);
  await caption(
    "DIME · Modular 3D top battles, persistent progression and a credit market.",
  );
  await hold(5500);
  await page.locator(".menu-art").hover();
  await hold(3500);
  await page.goto(base + "/#workshop");
  await page.locator(".forge-blade-name h2").waitFor();
  await hold(1200);
  await caption(
    "The market changes which components players can build and fight with.",
  );
  await hold(6000);
  await page.goto(base + "/#arena");
  await page.getByRole("button", { name: "IRON BOWL", exact: true }).click();
  await page.getByRole("button", { name: "Practice", exact: true }).click();
  await page.getByLabel("Player integrity", { exact: true }).waitFor();
  await page
    .locator(".launch-countdown")
    .waitFor({ state: "hidden", timeout: 20000 });
  await caption(
    "Steer, dash and brace. Impacts and movement create heat; core powers require charge. This footage is Practice.",
  );
  for (const key of ["KeyD", "KeyW", "KeyA", "KeyS"]) {
    await page.keyboard.down(key);
    await hold(900);
    await page.keyboard.up(key);
    await hold(1000);
  }
  await page.keyboard.down("KeyQ");
  await hold(1800);
  await page.keyboard.up("KeyQ");
  await page.keyboard.press("Escape");
  await page
    .getByRole("dialog", { name: "Match paused" })
    .getByRole("button", { name: "ARENA", exact: true })
    .click();
  await page.goto(base + "/#lab");
  await page
    .getByRole("heading", { name: "SHOP ENTRY", exact: true })
    .waitFor();
  await page.getByText("COMPUTED", { exact: true }).waitFor();
  await caption(
    "Native Flagsmith Experimentation: Blades first versus Deals first. All traffic shown here is synthetic.",
  );
  await hold(9000);
  await page.getByRole("button", { name: "TRY SHOP", exact: true }).click();
  await page.locator(".native-sandbox .market-showroom").waitFor();
  await hold(1500);
  await caption(
    "Flagsmith selects the first shop tab. This is the real Market component with a separate local wallet.",
  );
  await hold(8500);
  await page
    .locator(".native-sandbox")
    .getByRole("button", { name: "BUY", exact: true })
    .click();
  await caption(
    "A successful economy receipt triggers dime_native_purchase. Real account balances are untouched.",
  );
  await hold(6500);
  await page
    .locator(".native-sandbox")
    .getByRole("button", { name: "CLOSE", exact: true })
    .click();
  await caption(
    "360 batch visits. Every SDK ingestion batch returned HTTP 202. Provider counts match receipt evidence.",
  );
  await hold(10000);
  await page
    .getByRole("button", { name: "METHOD", exact: true })
    .last()
    .click();
  await caption(
    "The spending-cap model inspects one card. Its result validates affordability and event plumbing, not human preference.",
  );
  await hold(11000);
  await page.getByRole("button", { name: "RESULTS", exact: true }).click();
  await caption(
    "Separate sensitivity studies vary assumed choice rules. These are not native Bayesian results or real player findings.",
  );
  await hold(9000);
  await page.getByLabel("Experiment dimension").selectOption("economy");
  await hold(6000);
  await page.getByRole("button", { name: "RUNS", exact: true }).click();
  await caption(
    "Neutral, spotlight, budget and mock-ad scenarios retain their assumptions, seed and captured assignments.",
  );
  await hold(8500);
  await page.getByRole("button", { name: "FLAGS", exact: true }).click();
  await caption(
    "Public viewers see captured flags. Only the private operator can make scoped, audited changes with provider readback.",
  );
  await hold(9000);
  await page.getByRole("button", { name: "NATIVE", exact: true }).click();
  await caption(
    "Download the evidence. Next: a real-player pilot with fixed economics and pre-registered guardrails.",
  );
  await hold(8500);
  await page.screenshot({ path: "docs/measurements/demo-final-frame.png" });
  const video = page.video();
  await context.close();
  const path = await video.path();
  renameSync(path, "public/demo/dime-walkthrough.webm");
  console.log("Recorded public/demo/dime-walkthrough.webm");
} finally {
  await browser.close();
}
