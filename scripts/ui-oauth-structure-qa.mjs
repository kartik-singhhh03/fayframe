/**
 * Structural Google OAuth check — does NOT complete a real Google login.
 * Verifies the button exists and starts Supabase OAuth redirect.
 */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3010";
const OUT = path.resolve("docs/launch-qa/screenshots/ui-polish-matrix/oauth");
fs.mkdirSync(OUT, { recursive: true });

async function main() {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();

  await page.goto(`${BASE}/account`, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, "account-signin.png") });

  const btn = page.getByRole("button", { name: /sign in with google/i });
  const present = (await btn.count()) > 0;

  let oauthStarted = false;
  let redirectHost = null;
  let note = null;

  if (present) {
    // Listen for navigation toward Supabase / Google
    const navPromise = page
      .waitForURL(
        (url) =>
          /supabase\.co|accounts\.google\.com|google\.com\/o\/oauth|auth\/v1/i.test(
            url.href
          ),
        { timeout: 15_000 }
      )
      .then(() => true)
      .catch(() => false);

    await btn.click();
    oauthStarted = await navPromise;
    redirectHost = (() => {
      try {
        return new URL(page.url()).host;
      } catch {
        return page.url().slice(0, 80);
      }
    })();
    await page.screenshot({ path: path.join(OUT, "after-google-click.png") });
    note =
      "Stopped before completing Google account selection — no test credentials configured.";
  }

  await browser.close();

  const summary = {
    generatedAt: new Date().toISOString(),
    base: BASE,
    buttonPresent: present,
    oauthRedirectStarted: oauthStarted,
    redirectHost,
    realSignInCompleted: false,
    logoutVerified: false,
    sessionPersistenceVerified: false,
    status: present && oauthStarted ? "STRUCTURE_PASS" : present ? "BUTTON_ONLY" : "FAIL",
    note,
  };
  fs.writeFileSync(path.join(OUT, "oauth-structure.json"), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
