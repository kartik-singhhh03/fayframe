import { chromium, devices } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(
  __dirname,
  "..",
  "docs",
  "launch-qa",
  "screenshots",
  "mobile-editor-ux"
);
fs.mkdirSync(out, { recursive: true });

const base = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000";

const browser = await chromium.launch();
const context = await browser.newContext({
  ...devices["Pixel 5"],
  viewport: { width: 390, height: 844 },
});
await context.addInitScript(() => {
  localStorage.setItem(
    "ff_consent_v1",
    JSON.stringify({
      decided: true,
      analytics: false,
      advertising: false,
      updatedAt: Date.now(),
    })
  );
});
const page = await context.newPage();
await page.goto(`${base}/remove-background`, { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: /portrait/i }).first().click();
await page
  .getByRole("dialog", { name: /remove background editor/i })
  .waitFor({ timeout: 30000 });
await page.screenshot({
  path: path.join(out, "remove-bg-header-390.png"),
  fullPage: false,
});
await page.setViewportSize({ width: 320, height: 667 });
await page.screenshot({
  path: path.join(out, "remove-bg-header-320.png"),
  fullPage: false,
});
await page.goto(`${base}/studio`, { waitUntil: "domcontentloaded" });
await page.setViewportSize({ width: 375, height: 812 });
await page.screenshot({
  path: path.join(out, "studio-header-375.png"),
  fullPage: false,
});
await browser.close();
console.log("screenshots written to", out);
