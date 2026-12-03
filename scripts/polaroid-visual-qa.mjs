/**
 * Polaroid visual QA harness — does NOT modify the rendering engine.
 * Drives localhost:3000/studio, uploads one licensed portrait, captures
 * preview data-URLs (same composePopOut pipeline as Export) for A/B/C.
 */
import { chromium } from "playwright";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const outDir = path.join(root, "docs", "visual-qa", "review-4e021c9");
const photo = path.join(
  root,
  "docs",
  "visual-qa",
  "fixtures",
  "unsplash-michael-dam-portrait.jpg"
);

fs.mkdirSync(outDir, { recursive: true });

function dataUrlToBuffer(dataUrl) {
  const m = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
  if (!m) throw new Error("Expected base64 data URL");
  return { mime: m[1], buf: Buffer.from(m[2], "base64") };
}

async function waitForPreview(page, timeout = 120000) {
  await page.waitForFunction(
    () => {
      const img = document.querySelector('img[alt="Pop-out preview"]');
      return img && img.src && img.src.startsWith("data:image");
    },
    { timeout }
  );
  return page.evaluate(() => {
    const img = document.querySelector('img[alt="Pop-out preview"]');
    return img.src;
  });
}

async function main() {
  if (!fs.existsSync(photo)) {
    throw new Error(`Missing fixture: ${photo}`);
  }

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    acceptDownloads: true,
    viewport: { width: 1440, height: 1100 },
  });
  const page = await context.newPage();

  console.log("Opening studio…");
  await page.goto("http://localhost:3000/studio", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Pop-Out" }).click();

  console.log("Uploading portrait…");
  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles(photo);

  console.log("Waiting for segmentation + first render (may take minutes)…");
  await page.waitForSelector('img[alt="Pop-out preview"]', { timeout: 300000 });
  // Wait until "Updating" / "Rendering" settles
  await page.waitForTimeout(2000);
  let dataUrl = await waitForPreview(page, 300000);

  const scenes = [
    {
      id: "floating",
      button: /Floating Polaroid/i,
      caption: "Polaroid QA · Floating",
    },
    {
      id: "portrait",
      button: /Pop-Out Portrait/i,
      caption: "Polaroid QA · Portrait",
    },
    {
      id: "held",
      button: /Held Polaroid Scene/i,
      caption: "Polaroid QA · Held",
    },
  ];

  const meta = {
    checkpoint: "4e021c9",
    note: "Polaroid scene-graph exists as uncommitted work on top of 4e021c9",
    sourcePhoto: "docs/visual-qa/fixtures/unsplash-michael-dam-portrait.jpg",
    license: "Unsplash License — see fixtures/SOURCE_LICENSE.txt",
    photographer: "Michael Dam",
    scenes: {},
  };

  for (const scene of scenes) {
    console.log(`Scene: ${scene.id}`);
    await page.getByRole("button", { name: scene.button }).click();
    // Caption
    const caption = page.getByPlaceholder("Optional Polaroid note");
    if (await caption.count()) {
      await caption.fill(scene.caption);
    }
    await page.waitForTimeout(800);
    dataUrl = await waitForPreview(page, 120000);

    const { buf } = dataUrlToBuffer(dataUrl);
    const previewPath = path.join(outDir, `${scene.id}-preview.png`);
    const exportPath = path.join(outDir, `${scene.id}-export.png`);
    fs.writeFileSync(previewPath, buf);

    // Production export path: click Export and save download (same composePopOut).
    const downloadPromise = page.waitForEvent("download", { timeout: 120000 });
    await page.getByRole("button", { name: "Export" }).click();
    const download = await downloadPromise;
    await download.saveAs(exportPath);

    // UI screenshot of the running app for this scene
    await page.screenshot({
      path: path.join(outDir, `${scene.id}-ui.png`),
      fullPage: false,
    });

    const previewStat = fs.statSync(previewPath);
    const exportStat = fs.statSync(exportPath);
    meta.scenes[scene.id] = {
      preview: `${scene.id}-preview.png`,
      export: `${scene.id}-export.png`,
      ui: `${scene.id}-ui.png`,
      previewBytes: previewStat.size,
      exportBytes: exportStat.size,
      caption: scene.caption,
      previewEqualsExport: Buffer.compare(
        fs.readFileSync(previewPath),
        fs.readFileSync(exportPath)
      ) === 0,
    };
    console.log(
      `  saved preview ${previewStat.size}B, export ${exportStat.size}B, identical=${meta.scenes[scene.id].previewEqualsExport}`
    );
  }

  fs.writeFileSync(
    path.join(outDir, "capture-meta.json"),
    JSON.stringify(meta, null, 2)
  );
  console.log("Done. Meta written to capture-meta.json");
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
