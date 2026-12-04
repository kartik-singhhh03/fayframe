/**
 * Offline hero cutout prep for black-matte studio portraits.
 * Prefer careful chroma-key + hole fill + decontamination over re-running
 * IMG.LY on an image that is already background-removed (that creates holes).
 *
 * Usage: node scripts/prepare-hero-cutout.mjs
 * Optional: FORCE_IMGLY=1 to force segmentation instead.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const src = path.join(root, "public", "demos", "hero-source-cream.png");
const out = path.join(root, "public", "demos", "hero-subject.png");
const reportPath = path.join(
  root,
  "docs",
  "launch-qa",
  "HERO_CUTOUT_QUALITY_REPORT.md"
);

function isLikelyBackground(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const sum = r + g + b;
  // Pure / near-black studio matte only — preserve dark brown hair
  if (max <= 18 && sum <= 40) return true;
  if (max <= 28 && max - min <= 6 && sum <= 55) return true;
  // Compression / keying noise on black matte (pure primaries, not hair/skin)
  if (r > 200 && g < 45 && b < 45) return true;
  if (g > 200 && r < 45 && b < 45) return true;
  if (b > 200 && r < 45 && g < 45) return true;
  if (r > 190 && g > 170 && b < 50 && Math.abs(r - g) < 40) return true;
  return false;
}

function fillInteriorHoles(data, width, height) {
  for (let pass = 0; pass < 5; pass++) {
    const next = Buffer.from(data);
    for (let y = 3; y < height - 3; y++) {
      for (let x = 3; x < width - 3; x++) {
        const i = y * width + x;
        const a = data[i * 4 + 3];
        if (a > 48) continue;
        let opaqueN = 0;
        let sumR = 0,
          sumG = 0,
          sumB = 0,
          sumA = 0;
        for (let dy = -3; dy <= 3; dy++) {
          for (let dx = -3; dx <= 3; dx++) {
            if (dx === 0 && dy === 0) continue;
            const j = (y + dy) * width + (x + dx);
            const oa = data[j * 4 + 3];
            if (oa > 210) {
              opaqueN++;
              sumR += data[j * 4];
              sumG += data[j * 4 + 1];
              sumB += data[j * 4 + 2];
              sumA += oa;
            }
          }
        }
        // Strong enclosure → interior hole (nostrils, dense hair pockets)
        if (opaqueN >= 28) {
          const n = opaqueN;
          next[i * 4] = Math.round(sumR / n);
          next[i * 4 + 1] = Math.round(sumG / n);
          next[i * 4 + 2] = Math.round(sumB / n);
          next[i * 4 + 3] = 255;
        } else if (opaqueN >= 20 && a < 30) {
          const n = opaqueN;
          next[i * 4] = Math.round(sumR / n);
          next[i * 4 + 1] = Math.round(sumG / n);
          next[i * 4 + 2] = Math.round(sumB / n);
          next[i * 4 + 3] = Math.max(a, 230);
        }
      }
    }
    data.set(next);
  }
}

/**
 * Seal residual face/nose/skin holes that survive global enclosure fill.
 * Scoped to the central face band so hoop-earring centers stay transparent.
 */
function sealFaceRegionHoles(data, width, height) {
  const inFace = (x, y) =>
    x > width * 0.42 &&
    x < width * 0.62 &&
    y > height * 0.26 &&
    y < height * 0.48;

  for (let pass = 0; pass < 8; pass++) {
    const next = Buffer.from(data);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!inFace(x, y)) continue;
        const i = y * width + x;
        if (data[i * 4 + 3] > 50) continue;
        let n = 0;
        let sr = 0;
        let sg = 0;
        let sb = 0;
        for (let dy = -4; dy <= 4; dy++) {
          for (let dx = -4; dx <= 4; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            const j = ny * width + nx;
            if (data[j * 4 + 3] > 200) {
              n++;
              sr += data[j * 4];
              sg += data[j * 4 + 1];
              sb += data[j * 4 + 2];
            }
          }
        }
        if (n >= 12) {
          next[i * 4] = Math.round(sr / n);
          next[i * 4 + 1] = Math.round(sg / n);
          next[i * 4 + 2] = Math.round(sb / n);
          next[i * 4 + 3] = 255;
        }
      }
    }
    data.set(next);
  }
}

/** Fill tiny 1–4px pinholes tightly enclosed by opaque subject (not silhouette gaps). */
function sealTinyEnclosedHoles(data, width, height) {
  for (let pass = 0; pass < 3; pass++) {
    const next = Buffer.from(data);
    for (let y = 2; y < height - 2; y++) {
      for (let x = 2; x < width - 2; x++) {
        const i = y * width + x;
        if (data[i * 4 + 3] > 40) continue;
        let n = 0;
        let sr = 0;
        let sg = 0;
        let sb = 0;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            if (dx === 0 && dy === 0) continue;
            const j = (y + dy) * width + (x + dx);
            if (data[j * 4 + 3] > 200) {
              n++;
              sr += data[j * 4];
              sg += data[j * 4 + 1];
              sb += data[j * 4 + 2];
            }
          }
        }
        if (n >= 18) {
          next[i * 4] = Math.round(sr / n);
          next[i * 4 + 1] = Math.round(sg / n);
          next[i * 4 + 2] = Math.round(sb / n);
          next[i * 4 + 3] = 255;
        }
      }
    }
    data.set(next);
  }
}

function softHairFringe(data, width, height) {
  // Soften only true matte fringes (near black low alpha neighbors)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const a = data[i * 4 + 3];
      if (a === 0 || a === 255) continue;
      const r = data[i * 4];
      const g = data[i * 4 + 1];
      const b = data[i * 4 + 2];
      const max = Math.max(r, g, b);
      if (max < 55 && a < 160) {
        // keep strand but reduce matte contamination
        const t = a / 255;
        data[i * 4] = Math.round(r * t + 40 * (1 - t));
        data[i * 4 + 1] = Math.round(g * t + 32 * (1 - t));
        data[i * 4 + 2] = Math.round(b * t + 28 * (1 - t));
      }
    }
  }
}

function decontaminateEdges(data, width, height) {
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const a = data[i * 4 + 3];
      if (a < 24 || a > 245) continue;
      let sumR = 0,
        sumG = 0,
        sumB = 0,
        n = 0;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const j = (y + dy) * width + (x + dx);
          if (data[j * 4 + 3] > 230) {
            sumR += data[j * 4];
            sumG += data[j * 4 + 1];
            sumB += data[j * 4 + 2];
            n++;
          }
        }
      }
      if (n < 4) continue;
      const fr = sumR / n;
      const fg = sumG / n;
      const fb = sumB / n;
      const t = Math.min(0.9, 1 - a / 255);
      data[i * 4] = Math.round(data[i * 4] * (1 - t) + fr * t);
      data[i * 4 + 1] = Math.round(data[i * 4 + 1] * (1 - t) + fg * t);
      data[i * 4 + 2] = Math.round(data[i * 4 + 2] * (1 - t) + fb * t);
    }
  }
}

/**
 * Remove unnatural pure-red / neon fringe pixels left by matte compression noise.
 * Replaces with nearby opaque subject colour, or clears if no opaque neighbors.
 */
function scrubChromaFringe(data, width, height) {
  const isBad = (r, g, b) => {
    // Pure / near-pure red or magenta fringe (not natural hair/skin)
    if (r > 170 && g < 70 && b < 70) return true;
    if (r > 200 && g < 100 && b < 60 && r - g > 90) return true;
    // Neon yellow/green compression speckles
    if (r > 180 && g > 160 && b < 70 && Math.abs(r - g) < 50) return true;
    return false;
  };

  for (let pass = 0; pass < 3; pass++) {
    const next = Buffer.from(data);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const i = y * width + x;
        const a = data[i * 4 + 3];
        if (a < 8) continue;
        const r = data[i * 4];
        const g = data[i * 4 + 1];
        const b = data[i * 4 + 2];
        if (!isBad(r, g, b)) continue;

        let n = 0;
        let sr = 0;
        let sg = 0;
        let sb = 0;
        let sa = 0;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            if (dx === 0 && dy === 0) continue;
            const j = (y + dy) * width + (x + dx);
            const nr = data[j * 4];
            const ng = data[j * 4 + 1];
            const nb = data[j * 4 + 2];
            const na = data[j * 4 + 3];
            if (na > 180 && !isBad(nr, ng, nb)) {
              n++;
              sr += nr;
              sg += ng;
              sb += nb;
              sa += na;
            }
          }
        }
        if (n >= 3) {
          next[i * 4] = Math.round(sr / n);
          next[i * 4 + 1] = Math.round(sg / n);
          next[i * 4 + 2] = Math.round(sb / n);
          next[i * 4 + 3] = Math.max(a, Math.round(sa / n));
        } else {
          // Isolated fringe speck — drop to transparent
          next[i * 4 + 3] = 0;
        }
      }
    }
    data.set(next);
  }
}

async function blackMatteToAlpha(srcPath) {
  const { data, info } = await sharp(srcPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const rgba = Buffer.from(data);
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    if (isLikelyBackground(r, g, b)) {
      rgba[i + 3] = 0;
    } else {
      rgba[i + 3] = 255;
    }
  }
  fillInteriorHoles(rgba, info.width, info.height);
  sealFaceRegionHoles(rgba, info.width, info.height);
  sealTinyEnclosedHoles(rgba, info.width, info.height);
  // Rebuild soft fringe: pixels that were near-black neighbors of opaque subject
  softHairFringe(rgba, info.width, info.height);
  decontaminateEdges(rgba, info.width, info.height);
  scrubChromaFringe(rgba, info.width, info.height);
  return { rgba, width: info.width, height: info.height };
}

async function writeReport(outPath, method) {
  const { data, info } = await sharp(outPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const w = info.width;
  const h = info.height;
  let opaque = 0,
    transparent = 0,
    semi = 0;
  for (let i = 3; i < data.length; i += 4) {
    const a = data[i];
    if (a < 8) transparent++;
    else if (a > 240) opaque++;
    else semi++;
  }
  const total = opaque + transparent + semi;
  // Face / nose sample + full face-band hole count
  const cx = Math.floor(w * 0.52);
  const cy = Math.floor(h * 0.36);
  let faceMin = 255;
  for (let y = cy - 12; y <= cy + 12; y++) {
    for (let x = cx - 10; x <= cx + 10; x++) {
      faceMin = Math.min(faceMin, data[(y * w + x) * 4 + 3]);
    }
  }
  let faceBandHoles = 0;
  for (let y = Math.floor(h * 0.26); y < Math.floor(h * 0.48); y++) {
    for (let x = Math.floor(w * 0.42); x < Math.floor(w * 0.62); x++) {
      if (data[(y * w + x) * 4 + 3] < 40) faceBandHoles++;
    }
  }
  // Hair bun sample (upper center)
  const hx = Math.floor(w * 0.55);
  const hy = Math.floor(h * 0.18);
  let hairMin = 255;
  let hairOpaque = 0;
  let hairCount = 0;
  for (let y = hy - 20; y <= hy + 20; y++) {
    for (let x = hx - 25; x <= hx + 25; x++) {
      const a = data[(y * w + x) * 4 + 3];
      hairMin = Math.min(hairMin, a);
      hairCount++;
      if (a > 200) hairOpaque++;
    }
  }
  const md = `# Hero cutout quality report

Generated: ${new Date().toISOString()}
Source: \`public/demos/hero-source-cream.png\`
Output: \`public/demos/hero-subject.png\` (${w}×${h})
Method: **${method}**

## Pipeline
1. Black-matte → alpha (preserve dark brown hair; only near-black matte cleared)
2. Interior hole-fill (5 passes, strong enclosure) — nostrils / dense hair
3. Face-band seal (central face only; earring hoop centers stay open)
4. Tiny enclosed pinhole seal
5. Soft fringe cleanup + edge colour decontamination
6. Scrub pure-red / neon fringe speckles

## Metrics
| Metric | Value |
|--------|-------|
| Opaque (α>240) | ${opaque} (${((opaque / total) * 100).toFixed(1)}%) |
| Semi-transparent | ${semi} (${((semi / total) * 100).toFixed(1)}%) |
| Transparent (α<8) | ${transparent} (${((transparent / total) * 100).toFixed(1)}%) |
| Face/nose region min α | ${faceMin} |
| Face-band low-α holes (α<40) | ${faceBandHoles} |
| Hair-bun opaque share | ${((hairOpaque / hairCount) * 100).toFixed(1)}% (min α ${hairMin}) |

## Automated gates
- Face/nose min α ≥ 220: **${faceMin >= 220 ? "PASS" : "FAIL"}**
- Face-band holes = 0: **${faceBandHoles === 0 ? "PASS" : "FAIL"}**
- Hair-bun opaque share ≥ 55%: **${hairOpaque / hairCount >= 0.55 ? "PASS" : "FAIL"}**

## Licensing / source
- Source file: \`public/demos/hero-source-cream.png\` (studio black-matte cream-knit portrait used for offline cutout prep).
- Deliverable: \`public/demos/hero-subject.png\` — local optimized transparent PNG for the marketing hero only.
- Do not re-run browser ML on the homepage; cutout is static.

## Composites
See \`docs/launch-qa/cutout-composites/\` (ivory, white, forest, charcoal, grey, sage) and \`zoom-face-400.png\`.

## Honest limits
The source is a pre-composited black-matte portrait (not a full-scene RAW).
Fine wispy strands may still show residual matte fringing at 400% zoom.
Face-band seal closes nostril / skin punch-throughs without filling earring hoop centers.
`;
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, md);
  console.log(md);
}

async function main() {
  if (!fs.existsSync(src)) {
    console.error("Missing", src);
    process.exit(1);
  }

  let method = "black-matte-chroma + hole-fill + decontaminate";
  let rgba;
  let width;
  let height;

  if (process.env.FORCE_IMGLY === "1") {
    method = "imgly + hole-fill + decontaminate";
    const { removeBackground } = await import("@imgly/background-removal-node");
    const input = new Blob([fs.readFileSync(src)], { type: "image/png" });
    const blob = await removeBackground(input, {
      output: { format: "image/png", quality: 0.95 },
    });
    const buf = Buffer.from(await blob.arrayBuffer());
    const raw = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    rgba = Buffer.from(raw.data);
    width = raw.info.width;
    height = raw.info.height;
    fillInteriorHoles(rgba, width, height);
    sealFaceRegionHoles(rgba, width, height);
    sealTinyEnclosedHoles(rgba, width, height);
    decontaminateEdges(rgba, width, height);
    scrubChromaFringe(rgba, width, height);
  } else {
    const r = await blackMatteToAlpha(src);
    rgba = r.rgba;
    width = r.width;
    height = r.height;
  }

  await sharp(rgba, { raw: { width, height, channels: 4 } })
    .png({ compressionLevel: 8 })
    .toFile(out);

  console.log("Wrote", out, fs.statSync(out).size, "bytes");
  await writeReport(out, method);

  // Refresh composites
  const dir = path.join(root, "docs", "launch-qa", "cutout-composites");
  fs.mkdirSync(dir, { recursive: true });
  const bgs = [
    ["ivory", "#FAF9F5"],
    ["white", "#FFFFFF"],
    ["forest", "#0C3410"],
    ["charcoal", "#2A2A2A"],
    ["grey", "#9A9A9A"],
    ["sage", "#7D8472"],
  ];
  for (const [name, hex] of bgs) {
    const rr = parseInt(hex.slice(1, 3), 16);
    const gg = parseInt(hex.slice(3, 5), 16);
    const bb = parseInt(hex.slice(5, 7), 16);
    await sharp({
      create: {
        width,
        height,
        channels: 3,
        background: { r: rr, g: gg, b: bb },
      },
    })
      .composite([{ input: out, blend: "over" }])
      .png()
      .toFile(path.join(dir, `composite-${name}.png`));
  }
  const cx = Math.floor(width * 0.52);
  const cy = Math.floor(height * 0.36);
  const crop = 140;
  await sharp(out)
    .extract({
      left: Math.max(0, cx - crop / 2),
      top: Math.max(0, cy - crop / 2),
      width: crop,
      height: crop,
    })
    .resize(560, 560, { kernel: "nearest" })
    .png()
    .toFile(path.join(dir, "zoom-face-400.png"));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
