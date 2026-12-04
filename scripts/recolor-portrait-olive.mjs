/**
 * Demo portrait assets for homepage showcases.
 *
 * Default: copy clean Unsplash source → portrait-olive.* (no garment tint).
 * Optional: node scripts/recolor-portrait-olive.mjs --attempt-olive
 *   tries clothing-only #A3AA86 recolor with face QA; aborts to clean on failure.
 *
 * Never ship a green-tinted face as a marketing demo.
 */
import sharp from "sharp";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const attemptOlive = process.argv.includes("--attempt-olive");
const OLIVE = { r: 163, g: 170, b: 134 };

function rgbToHsv(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
        break;
      case g:
        h = ((b - r) / d + 2) * 60;
        break;
      default:
        h = ((r - g) / d + 4) * 60;
    }
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

function inFaceProtect(x, y, w, h) {
  const cx = w * 0.5;
  const cy = h * 0.27;
  const rx = w * 0.3;
  const ry = h * 0.24;
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  if (dx * dx + dy * dy <= 1) return true;
  if (y >= h * 0.32 && y <= h * 0.54 && Math.abs(x / w - 0.5) < 0.2) return true;
  return false;
}

function inGarment(x, y, w, h) {
  if (y < h * 0.46 || y > h * 0.97) return false;
  const nx = Math.abs(x / w - 0.5);
  return nx <= (y < h * 0.58 ? 0.4 : 0.5);
}

function isGarmentHue(r, g, b) {
  const { h, s, v } = rgbToHsv(r, g, b);
  const red = h <= 18 || h >= 345;
  return red && s >= 0.18 && v >= 0.12 && v <= 0.92;
}

function toOlive(r, g, b) {
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const t = Math.max(0.4, Math.min(1.2, lum / 115));
  return [
    Math.min(255, Math.round(OLIVE.r * t)),
    Math.min(255, Math.round(OLIVE.g * t)),
    Math.min(255, Math.round(OLIVE.b * t)),
  ];
}

function faceQa(buf, w, h) {
  let n = 0;
  let bad = 0;
  for (let y = Math.floor(h * 0.2); y < Math.floor(h * 0.42); y++) {
    for (let x = Math.floor(w * 0.36); x < Math.floor(w * 0.64); x++) {
      const i = (y * w + x) * 4;
      if (buf[i + 3] < 40) continue;
      n++;
      if (buf[i + 1] > buf[i] + 4) bad++;
    }
  }
  return n > 200 && bad / n < 0.015;
}

function garmentCoverage(buf, w, h) {
  let candidates = 0;
  let changed = 0;
  for (let y = Math.floor(h * 0.5); y < Math.floor(h * 0.85); y++) {
    for (let x = Math.floor(w * 0.3); x < Math.floor(w * 0.7); x++) {
      const i = (y * w + x) * 4;
      if (buf[i + 3] < 40) continue;
      const r = buf[i];
      const g = buf[i + 1];
      const b = buf[i + 2];
      if (!isGarmentHue(r, g, b) && !(g > r + 5 && Math.abs(g - OLIVE.g) < 50)) {
        continue;
      }
      candidates++;
      // Count olive-ish pixels as changed
      if (g >= r - 5 && g > b && Math.abs(g - OLIVE.g) < 55) changed++;
    }
  }
  return candidates > 0 ? changed / candidates : 0;
}

async function writeClean() {
  await sharp(path.join(root, "public/demos/portrait-source.jpg"))
    .jpeg({ quality: 93 })
    .toFile(path.join(root, "public/demos/portrait-olive.jpg"));
  await sharp(path.join(root, "public/demos/portrait-cutout.png"))
    .png()
    .toFile(path.join(root, "public/demos/portrait-olive-cutout.png"));
  console.log("Wrote clean demo portraits (no garment recolor)");
}

async function attemptRecolor(input, output, jpeg) {
  const { data, info } = await sharp(input)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const buf = Buffer.from(data);
  const { width: w, height: h } = info;
  let n = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (buf[i + 3] < 8) continue;
      if (inFaceProtect(x, y, w, h)) continue;
      if (!inGarment(x, y, w, h)) continue;
      if (!isGarmentHue(buf[i], buf[i + 1], buf[i + 2])) continue;
      const [nr, ng, nb] = toOlive(buf[i], buf[i + 1], buf[i + 2]);
      buf[i] = nr;
      buf[i + 1] = ng;
      buf[i + 2] = nb;
      n++;
    }
  }
  if (!faceQa(buf, w, h)) throw new Error("face QA failed");
  const coverage = garmentCoverage(buf, w, h);
  if (coverage < 0.85) throw new Error(`garment coverage too low (${coverage.toFixed(2)})`);
  const pipeline = sharp(buf, { raw: { width: w, height: h, channels: 4 } });
  if (jpeg) await pipeline.jpeg({ quality: 92 }).toFile(output);
  else await pipeline.png().toFile(output);
  console.log("Wrote olive", output, n, "pixels", "coverage", coverage.toFixed(2));
}

if (!attemptOlive) {
  await writeClean();
} else {
  try {
    await attemptRecolor(
      path.join(root, "public/demos/portrait-source.jpg"),
      path.join(root, "public/demos/portrait-olive.jpg"),
      true
    );
    await attemptRecolor(
      path.join(root, "public/demos/portrait-cutout.png"),
      path.join(root, "public/demos/portrait-olive-cutout.png"),
      false
    );
  } catch (e) {
    console.error("Olive attempt failed:", e.message);
    await writeClean();
  }
}
