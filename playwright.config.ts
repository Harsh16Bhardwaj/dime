import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./browser-tests", timeout: 120000, workers: 1,
  use: { baseURL: process.env.DIME_TEST_URL??"http://127.0.0.1:5183", viewport: { width: 1440, height: 1000 },
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROME_PATH ?? (process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : undefined) } },
  webServer: process.env.DIME_TEST_URL?undefined:{ command: "npm run dev", url: "http://127.0.0.1:5183", reuseExistingServer: true },
  reporter: [["list"]],
});
