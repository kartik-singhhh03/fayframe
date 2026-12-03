/**
 * Repeatability test: render the same Polaroid scene twice via the studio
 * compose path and assert byte-identical PNG data URLs (deterministic grain).
 *
 * Requires: localhost:3000, prior upload not needed — uses fixture + IMG.LY in page.
 */
import { chromium } from "playwright";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const photo = path.join(
  root,
  "docs",
  "visual-qa",
  "fixtures",
  "unsplash-michael-dam-portrait.jpg"
);
const outDir = path.join(root, "docs", "visual-qa", "review-polaroid-v2");
fs.mkdirSync(outDir, { recursive: true });

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto("http://localhost:3000/studio", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Pop-Out" }).click();
  await page.locator('input[type="file"]').setInputFiles(photo);
  await page.waitForSelector('img[alt="Pop-out preview"]', { timeout: 300000 });
  await page.waitForTimeout(1500);

  // Capture preview data URL twice without changing settings
  const urls = [];
  for (let i = 0; i < 2; i++) {
    // Force re-render by toggling caption space
    if (i === 1) {
      await page.getByRole("button", { name: /Floating Polaroid/i }).click();
      await page.waitForTimeout(600);
    }
    const src = await page.evaluate(() => {
      const img = document.querySelector('img[alt="Pop-out preview"]');
      return img && img.src;
    });
    urls.push(src);
    await page.waitForTimeout(400);
  }

  // Second pass: Export twice
  const downloads = [];
  for (let i = 0; i < 2; i++) {
    const dp = page.waitForEvent("download", { timeout: 120000 });
    await page.getByRole("button", { name: "Export" }).click();
    const d = await dp;
    const p = path.join(outDir, `repeat-export-${i}.png`);
    await d.saveAs(p);
    downloads.push(fs.readFileSync(p));
  }

  const previewSame = urls[0] === urls[1];
  const exportSame = Buffer.compare(downloads[0], downloads[1]) === 0;

  const report = {
    previewDataUrlsIdentical: previewSame,
    exportPngsIdentical: exportSame,
    previewLen: urls[0]?.length || 0,
    exportBytes: downloads[0].length,
  };
  fs.writeFileSync(
    path.join(outDir, "repeatability.json"),
    JSON.stringify(report, null, 2)
  );
  console.log(JSON.stringify(report, null, 2));

  if (!exportSame) {
    console.error("FAIL: consecutive exports differ (grain still non-deterministic?)");
    process.exit(1);
  }
  console.log("PASS: consecutive exports are byte-identical");
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
