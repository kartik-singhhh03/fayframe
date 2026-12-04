/**
 * Fayframe pre-launch responsive screenshot QA.
 * Captures pages × viewports, measures overflow, writes JSON + PNG matrix.
 *
 * Usage:
 *   PLAYWRIGHT_BASE_URL=http://127.0.0.1:3010 node scripts/ui-polish-screenshot-qa.mjs
 */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3010";
const OUT = path.resolve("docs/launch-qa/screenshots/ui-polish-matrix");
const WIDTHS = [320, 360, 375, 390, 430, 768, 1024, 1280, 1440, 1920];
const HEIGHT = 900;

const PAGES = [
  { id: "home", path: "/", scrollFooter: true },
  { id: "pricing", path: "/pricing" },
  { id: "account", path: "/account" },
  { id: "advertise", path: "/advertise" },
  { id: "studio", path: "/studio" },
  { id: "remove-bg", path: "/remove-background" },
  { id: "text-behind-seo", path: "/text-behind-image" },
];

fs.mkdirSync(OUT, { recursive: true });

function slug(w) {
  return String(w).padStart(4, "0");
}

async function measure(page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const body = document.body;
    const scrollW = Math.max(doc.scrollWidth, body.scrollWidth);
    const clientW = doc.clientWidth;
    const overflowX = scrollW > clientW + 1;

    const clipped = [];
    const candidates = document.querySelectorAll(
      "h1,h2,h3,button,a,input,textarea,label,.ff-hero-title,.brand-signature__eyebrow"
    );
    for (const el of candidates) {
      const cs = getComputedStyle(el);
      if (cs.overflow === "hidden" || cs.overflowY === "hidden") {
        if (el.scrollHeight > el.clientHeight + 2) {
          clipped.push({
            tag: el.tagName,
            text: (el.textContent || "").trim().slice(0, 48),
            scrollH: el.scrollHeight,
            clientH: el.clientHeight,
          });
        }
      }
    }

    const ads = document.querySelector("[data-ad-placement]");
    const brand = document.querySelector(".brand-signature");
    const ready = Array.from(document.querySelectorAll("h2")).find((h) =>
      (h.textContent || "").includes("Ready when you are")
    );
    const readySec = ready?.closest("section");
    let gapReadyBrand = null;
    if (brand && readySec) {
      gapReadyBrand = Math.round(
        brand.getBoundingClientRect().top - readySec.getBoundingClientRect().bottom
      );
    }

    const envLeak = /DODO_LIVE_CHECKOUT_ENABLED|DODO_SPONSOR_LIVE_ENABLED/.test(
      document.body.innerText
    );

    return {
      scrollW,
      clientW,
      overflowX,
      clipped: clipped.slice(0, 8),
      adsPresent: !!ads,
      adsH: ads ? Math.round(ads.getBoundingClientRect().height) : 0,
      gapReadyBrand,
      envLeak,
      title: document.title,
    };
  });
}

async function shot(page, name) {
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

async function runPage(browser, pageDef, width) {
  const context = await browser.newContext({
    viewport: { width, height: HEIGHT },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const consoleErrors = [];
  const failed = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text().slice(0, 200));
  });
  page.on("pageerror", (err) => consoleErrors.push(String(err).slice(0, 200)));
  page.on("requestfailed", (req) => {
    const u = req.url();
    if (/adsbygoogle|googlesyndication|analytics|vercel|doubleclick/i.test(u)) return;
    failed.push({ url: u.slice(0, 160), err: req.failure()?.errorText || "fail" });
  });

  const url = `${BASE}${pageDef.path}`;
  let navOk = true;
  let navError = null;
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await page.waitForTimeout(700);
  } catch (e) {
    navOk = false;
    navError = String(e).slice(0, 200);
  }

  const topName = `${pageDef.id}-w${slug(width)}-top`;
  let topFile = null;
  let metrics = null;
  let footerFile = null;
  let editor = null;

  if (navOk) {
    topFile = await shot(page, topName);
    metrics = await measure(page);

    if (pageDef.scrollFooter) {
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(400);
      footerFile = await shot(page, `${pageDef.id}-w${slug(width)}-footer`);
      const m2 = await measure(page);
      metrics.gapReadyBrand = m2.gapReadyBrand;
      metrics.adsPresent = m2.adsPresent;
      metrics.adsH = m2.adsH;
    }

    if (pageDef.id === "studio" || pageDef.id === "remove-bg") {
      editor = await page.evaluate(() => {
        const upload =
          document.querySelector('input[type="file"]') ||
          document.querySelector("[data-upload]") ||
          Array.from(document.querySelectorAll("button,label,a")).find((el) =>
            /upload|drop|choose|select image/i.test(el.textContent || "")
          );
        const canvas =
          document.querySelector("canvas") ||
          document.querySelector("[data-canvas]") ||
          document.querySelector(".ff-frame-stage");
        const exportBtn = Array.from(
          document.querySelectorAll("button,a")
        ).find((el) => /export|download|save/i.test(el.textContent || ""));
        const overflowX =
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth + 1;
        return {
          hasUploadUi: !!upload,
          hasCanvasOrStage: !!canvas,
          hasExportOrDownload: !!exportBtn,
          overflowX,
          bodyTextSample: (document.body.innerText || "").slice(0, 120),
        };
      });
    }

    // Advertise form: focus first text input and check clip
    if (pageDef.id === "advertise" && width <= 430) {
      const formCheck = await page.evaluate(() => {
        const input = document.querySelector(
          'input.ff-form-control, input[type="text"], input[type="url"], input[type="email"]'
        );
        if (!input) return { found: false };
        input.focus();
        const r = input.getBoundingClientRect();
        const parent = input.parentElement?.getBoundingClientRect();
        return {
          found: true,
          left: Math.round(r.left),
          width: Math.round(r.width),
          parentLeft: parent ? Math.round(parent.left) : null,
          clippedLeft: parent ? r.left < parent.left - 1 : false,
        };
      });
      metrics.formCheck = formCheck;
    }
  }

  await context.close();

  const status =
    !navOk
      ? "FAIL"
      : metrics?.overflowX ||
          metrics?.envLeak ||
          (metrics?.clipped?.length > 0) ||
          (metrics?.gapReadyBrand != null && metrics.gapReadyBrand > 40)
        ? "FAIL"
        : "PASS";

  return {
    page: pageDef.id,
    path: pageDef.path,
    width,
    status,
    navOk,
    navError,
    topFile: topFile ? path.relative(process.cwd(), topFile) : null,
    footerFile: footerFile ? path.relative(process.cwd(), footerFile) : null,
    metrics,
    editor,
    consoleErrors: consoleErrors.slice(0, 6),
    failedRequests: failed.slice(0, 8),
  };
}

async function main() {
  console.log(`Base URL: ${BASE}`);
  console.log(`Output: ${OUT}`);

  const browser = await chromium.launch({ headless: true });
  const results = [];

  for (const pageDef of PAGES) {
    for (const width of WIDTHS) {
      process.stdout.write(`  ${pageDef.id} @ ${width}… `);
      try {
        const row = await runPage(browser, pageDef, width);
        results.push(row);
        console.log(row.status);
      } catch (e) {
        results.push({
          page: pageDef.id,
          path: pageDef.path,
          width,
          status: "FAIL",
          error: String(e).slice(0, 300),
        });
        console.log("FAIL", String(e).slice(0, 80));
      }
    }
  }

  await browser.close();

  const summary = {
    generatedAt: new Date().toISOString(),
    baseURL: BASE,
    widths: WIDTHS,
    pages: PAGES.map((p) => p.id),
    counts: {
      total: results.length,
      pass: results.filter((r) => r.status === "PASS").length,
      fail: results.filter((r) => r.status === "FAIL").length,
    },
    results,
  };

  const jsonPath = path.join(OUT, "matrix-results.json");
  fs.writeFileSync(jsonPath, JSON.stringify(summary, null, 2));
  console.log(`\nWrote ${jsonPath}`);
  console.log(
    `PASS ${summary.counts.pass} / FAIL ${summary.counts.fail} / TOTAL ${summary.counts.total}`
  );

  // Print FAIL details
  for (const r of results.filter((x) => x.status === "FAIL")) {
    console.log(
      `FAIL ${r.page}@${r.width}: overflow=${r.metrics?.overflowX} envLeak=${r.metrics?.envLeak} gap=${r.metrics?.gapReadyBrand} clipped=${r.metrics?.clipped?.length || 0} err=${r.navError || r.error || ""}`
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
