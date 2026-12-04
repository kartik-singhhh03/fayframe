/**
 * Offline garment recolor: red turtleneck → muted olive #A3AA86.
 * Preserves face/lips; writes portrait-olive.jpg + portrait-olive-cutout.png.
 */
import sharp from "sharp";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const OLIVE = { r: 163, g: 170, b: 134 };

function protectedSkin(x, y, w, h) {
  const fx = (x / w - 0.5) / 0.19;
  const fy = (y / h - 0.25) / 0.14;
  if (fx * fx + fy * fy < 1 && y < h * 0.39) return true;
  if (y > h * 0.33 && y < h * 0.39 && x > w * 0.4 && x < w * 0.6) return true;
  return false;
}

function shouldRecolor(r, g, b, x, y, w, h) {
  if (y < h * 0.39) return false;
  if (protectedSkin(x, y, w, h)) return false;
  if (r < 48) return false;
  if (r > g + 12 && r > b + 8) {
    const sat =
      (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(r, g, b);
    if (sat < 0.1) return false;
    if (y < h * 0.5 && sat < 0.24 && g > 0.72 * r && r - g < 24) return false;
    return true;
  }
  return false;
}

function toOlive(r, g, b) {
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const t = Math.max(0.3, Math.min(1.35, lum / 135));
  return [
    Math.min(255, Math.round(OLIVE.r * t)),
    Math.min(255, Math.round(OLIVE.g * t)),
    Math.min(255, Math.round(OLIVE.b * t)),
  ];
}

async function run(input, output, jpeg) {
  const { data, info } = await sharp(input)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const buf = Buffer.from(data);
  const w = info.width;
  const h = info.height;
  let n = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (buf[i + 3] < 8) continue;
      if (!shouldRecolor(buf[i], buf[i + 1], buf[i + 2], x, y, w, h)) continue;
      const [nr, ng, nb] = toOlive(buf[i], buf[i + 1], buf[i + 2]);
      buf[i] = nr;
      buf[i + 1] = ng;
      buf[i + 2] = nb;
      n++;
    }
  }
  const pipeline = sharp(buf, { raw: { width: w, height: h, channels: 4 } });
  if (jpeg) await pipeline.jpeg({ quality: 92 }).toFile(output);
  else await pipeline.png().toFile(output);
  console.log("Wrote", output, n, "pixels");
}

await run(
  path.join(root, "public/demos/portrait-source.jpg"),
  path.join(root, "public/demos/portrait-olive.jpg"),
  true
);
await run(
  path.join(root, "public/demos/portrait-cutout.png"),
  path.join(root, "public/demos/portrait-olive-cutout.png"),
  false
);
