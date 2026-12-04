/**
 * Compare production (fayframe.com) vs local for polish drift + console/network.
 * Does not change DNS or deploy.
 */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const LOCAL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3010";
const PROD = process.env.PLAYWRIGHT_PROD_URL || "https://fayframe.com";
const OUT = path.resolve("docs/launch-qa/screenshots/ui-polish-matrix/prod-vs-local");
fs.mkdirSync(OUT, { recursive: true });

const PAGES = ["/", "/pricing", "/advertise", "/studio", "/account"];
const WIDTH = 1440;
const HEIGHT = 900;

async function capture(browser, origin, label, route) {
  const ctx = await browser.newContext({
    viewport: { width: WIDTH, height: HEIGHT },
  });
  const page = await ctx.newPage();
  const consoleErrors = [];
  const failed = [];
  page.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text().slice(0, 180));
  });
  page.on("pageerror", (e) => consoleErrors.push(String(e).slice(0, 180)));
  page.on("requestfailed", (req) => {
    const u = req.url();
    if (/adsbygoogle|googlesyndication|doubleclick|analytics|vercel|hotjar/i.test(u))
      return;
    failed.push({ url: u.slice(0, 140), err: req.failure()?.errorText });
  });

  let ok = true;
  let err = null;
  try {
    await page.goto(`${origin}${route}`, {
      waitUntil: "domcontentloaded",
      timeout: 60_000,
    });
    await page.waitForTimeout(1200);
  } catch (e) {
    ok = false;
    err = String(e).slice(0, 200);
  }

  const metrics = ok
    ? await page.evaluate(() => {
        const envLeak = /DODO_LIVE_CHECKOUT_ENABLED|DODO_SPONSOR_LIVE_ENABLED/.test(
          document.body.innerText
        );
        const ads = document.querySelector("[data-ad-placement]");
        const brand = document.querySelector(".brand-signature");
        const ready = Array.from(document.querySelectorAll("h2")).find((h) =>
          (h.textContent || "").includes("Ready when you are")
        );
        const readySec = ready?.closest("section");
        let gap = null;
        if (brand && readySec) {
          gap = Math.round(
            brand.getBoundingClientRect().top -
              readySec.getBoundingClientRect().bottom
          );
        }
        const fonts = [...document.fonts].slice(0, 8).map((f) => f.family);
        return {
          overflowX:
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth + 1,
          envLeak,
          adsH: ads ? Math.round(ads.getBoundingClientRect().height) : 0,
          gapReadyBrand: gap,
          title: document.title,
          fontFamilies: fonts,
          bg: getComputedStyle(document.body).backgroundColor,
        };
      })
    : null;

  const file = path.join(
    OUT,
    `${label}-${route === "/" ? "home" : route.slice(1).replace(/\//g, "-")}.png`
  );
  if (ok) await page.screenshot({ path: file, fullPage: false });
  await ctx.close();
  return {
    origin,
    route,
    ok,
    err,
    metrics,
    screenshot: ok ? path.relative(process.cwd(), file) : null,
    consoleErrors: consoleErrors.slice(0, 8),
    failedRequests: failed.slice(0, 8),
  };
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const results = [];
  for (const route of PAGES) {
    console.log(`local ${route}`);
    results.push(await capture(browser, LOCAL, "local", route));
    console.log(`prod  ${route}`);
    results.push(await capture(browser, PROD, "prod", route));
  }
  await browser.close();

  const comparisons = PAGES.map((route) => {
    const local = results.find((r) => r.origin === LOCAL && r.route === route);
    const prod = results.find((r) => r.origin === PROD && r.route === route);
    const drift = [];
    if (local?.metrics && prod?.metrics) {
      if ((prod.metrics.adsH || 0) > 40 && (local.metrics.adsH || 0) === 0) {
        drift.push(
          `prod still reserves AdSense blank (~${prod.metrics.adsH}px); local collapsed`
        );
      }
      if (
        prod.metrics.gapReadyBrand != null &&
        local.metrics.gapReadyBrand != null &&
        prod.metrics.gapReadyBrand - local.metrics.gapReadyBrand > 40
      ) {
        drift.push(
          `footer gap prod=${prod.metrics.gapReadyBrand} vs local=${local.metrics.gapReadyBrand}`
        );
      }
      if (prod.metrics.envLeak && !local.metrics.envLeak) {
        drift.push("prod still leaks DODO env var names in UI");
      }
    }
    return {
      route,
      drift,
      localStatus: local?.ok ? "OK" : "FAIL",
      prodStatus: prod?.ok ? "OK" : "FAIL",
    };
  });

  const summary = {
    generatedAt: new Date().toISOString(),
    local: LOCAL,
    prod: PROD,
    note: "Preview Vercel deploy not authenticated in this environment — compared public production instead.",
    comparisons,
    results,
  };
  const outFile = path.join(OUT, "prod-vs-local.json");
  fs.writeFileSync(outFile, JSON.stringify(summary, null, 2));
  console.log(JSON.stringify({ outFile, comparisons }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
