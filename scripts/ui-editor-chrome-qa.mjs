/**
 * Deeper editor chrome QA: empty states + sample/upload affordances.
 */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3010";
const OUT = path.resolve("docs/launch-qa/screenshots/ui-polish-matrix/editor");
fs.mkdirSync(OUT, { recursive: true });

async function inspect(page) {
  return page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll("button,a,[role='button']")).map(
      (el) => (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 60)
    );
    const tabs = Array.from(document.querySelectorAll("button,a,[role='tab']"))
      .map((el) => (el.textContent || "").trim())
      .filter((t) => /style|text|image|layers|more|export|download|upload|refine|undo|redo/i.test(t));
    const floating = Array.from(document.querySelectorAll("body *")).filter((el) => {
      const cs = getComputedStyle(el);
      if (cs.position !== "fixed" && cs.position !== "sticky") return false;
      const t = (el.textContent || "").trim();
      return /sign in with google/i.test(t);
    });
    const overlaps = floating.map((el) => {
      const r = el.getBoundingClientRect();
      return {
        text: (el.textContent || "").trim().slice(0, 40),
        top: Math.round(r.top),
        left: Math.round(r.left),
        bottom: Math.round(r.bottom),
        right: Math.round(r.right),
        z: getComputedStyle(el).zIndex,
      };
    });
    return {
      overflowX:
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth + 1,
      hasFileInput: !!document.querySelector('input[type="file"]'),
      hasCanvas: !!document.querySelector("canvas"),
      sampleVisible: /OR TRY A SAMPLE|Portrait|sample/i.test(document.body.innerText),
      tabLabels: [...new Set(tabs)].slice(0, 20),
      buttonSample: buttons.filter(Boolean).slice(0, 25),
      googleOverlays: overlaps,
    };
  });
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const cases = [
    { id: "studio-mobile", url: "/studio", w: 390, h: 844 },
    { id: "studio-desktop", url: "/studio", w: 1440, h: 900 },
    { id: "remove-mobile", url: "/remove-background", w: 390, h: 844 },
    { id: "remove-desktop", url: "/remove-background", w: 1440, h: 900 },
  ];
  const results = [];

  for (const c of cases) {
    const ctx = await browser.newContext({ viewport: { width: c.w, height: c.h } });
    const page = await ctx.newPage();
    await page.goto(`${BASE}${c.url}`, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await page.waitForTimeout(900);
    const before = await inspect(page);
    await page.screenshot({
      path: path.join(OUT, `${c.id}-empty.png`),
      fullPage: false,
    });

    // Try sample if present (studio)
    let afterSample = null;
    const sample = page.getByText(/Portrait|Try a sample|OR TRY A SAMPLE/i).first();
    if (await sample.count()) {
      try {
        // Click the portrait sample card if clickable
        const portrait = page.getByText("Portrait", { exact: true }).first();
        if (await portrait.count()) {
          await portrait.click({ timeout: 3000 }).catch(() => {});
          await page.waitForTimeout(2500);
        }
      } catch {
        /* sample optional */
      }
      afterSample = await inspect(page);
      await page.screenshot({
        path: path.join(OUT, `${c.id}-after-sample.png`),
        fullPage: false,
      });
    }

    // OAuth button presence (do not click through to Google)
    const googleBtn = page.getByRole("button", { name: /sign in with google/i });
    const googleLink = page.getByRole("link", { name: /sign in with google/i });
    const googlePresent =
      (await googleBtn.count()) > 0 || (await googleLink.count()) > 0;

    results.push({
      id: c.id,
      url: c.url,
      viewport: { w: c.w, h: c.h },
      before,
      afterSample,
      googlePresent,
      status:
        before.overflowX || (afterSample && afterSample.overflowX) ? "FAIL" : "PASS",
    });
    await ctx.close();
  }

  await browser.close();
  const outFile = path.join(OUT, "editor-chrome-results.json");
  fs.writeFileSync(
    outFile,
    JSON.stringify({ generatedAt: new Date().toISOString(), base: BASE, results }, null, 2)
  );
  console.log(JSON.stringify({ outFile, results }, null, 2));
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
