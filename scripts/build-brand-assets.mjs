/**
 * Build Fayframe brand rasters (PNG/ICO) and marketing creatives from SVG sources.
 * Uses sharp only — no third-party logos or stock packs.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const brand = join(root, "public", "brand");

const COLORS = {
  background: "#FAF9F5",
  forest: "#0C3410",
  forestSoft: "#173D2A",
  sage: "#7D8472",
  sageDark: "#626B58",
  ivory: "#E9EAE1",
  champagne: "#BDA77D",
  white: "#FFFFFF",
  muted: "#5C6359",
};

function ensureDir(p) {
  mkdirSync(p, { recursive: true });
}

async function svgToPng(svgPath, outPath, width, height) {
  const buf = readFileSync(svgPath);
  await sharp(buf, { density: 300 })
    .resize(width, height, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(outPath);
}

/** Build a valid ICO containing PNG images (Vista+). */
function pngsToIco(frames) {
  // frames: [{ width, height, png: Buffer }]
  const count = frames.length;
  const headerSize = 6 + count * 16;
  let offset = headerSize;
  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type icon
  header.writeUInt16LE(count, 4);
  const bodies = [];
  for (let i = 0; i < count; i++) {
    const { width, height, png } = frames[i];
    const entryAt = 6 + i * 16;
    header.writeUInt8(width >= 256 ? 0 : width, entryAt);
    header.writeUInt8(height >= 256 ? 0 : height, entryAt + 1);
    header.writeUInt8(0, entryAt + 2); // color palette
    header.writeUInt8(0, entryAt + 3); // reserved
    header.writeUInt16LE(1, entryAt + 4); // color planes
    header.writeUInt16LE(32, entryAt + 6); // bit count
    header.writeUInt32LE(png.length, entryAt + 8);
    header.writeUInt32LE(offset, entryAt + 12);
    bodies.push(png);
    offset += png.length;
  }
  return Buffer.concat([header, ...bodies]);
}

async function rasterFaviconFromSvg(svgPath, size) {
  const png = await sharp(readFileSync(svgPath), { density: 400 })
    .resize(size, size, {
      fit: "contain",
      background: { r: 250, g: 249, b: 245, alpha: 1 },
    })
    .png()
    .toBuffer();
  return { width: size, height: size, png };
}

function escapeXml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function marketingSvg({
  width,
  height,
  headline,
  subline,
  kicker,
  variant = "brand",
}) {
  const pad = Math.round(width * 0.06);
  const titleSize = Math.round(width * (height / width > 1.2 ? 0.072 : 0.055));
  const subSize = Math.round(width * 0.028);
  const kickerSize = Math.round(width * 0.018);
  const mark = Math.round(width * 0.035);

  let accentBlock = "";
  if (variant === "textbehind") {
    accentBlock = `
      <text x="${pad}" y="${height - pad - subSize * 3}" font-family="Georgia, serif" font-size="${Math.round(titleSize * 1.35)}" font-weight="700" fill="${COLORS.forest}" opacity="0.12">BEHIND</text>`;
  } else if (variant === "removebg") {
    accentBlock = `
      <rect x="${width - pad - Math.round(width * 0.28)}" y="${pad}" width="${Math.round(width * 0.28)}" height="${Math.round(height * 0.42)}" fill="url(#check)" opacity="0.55"/>`;
  } else if (variant === "pro") {
    accentBlock = `
      <rect x="${pad}" y="${height - pad - 8}" width="${Math.round(width * 0.22)}" height="4" fill="${COLORS.champagne}"/>`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${COLORS.background}"/>
      <stop offset="55%" stop-color="#F5EFE6"/>
      <stop offset="100%" stop-color="${COLORS.ivory}"/>
    </linearGradient>
    <radialGradient id="glow" cx="70%" cy="30%" r="55%">
      <stop offset="0%" stop-color="${COLORS.sage}" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="${COLORS.sage}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="check" width="16" height="16" patternUnits="userSpaceOnUse">
      <rect width="8" height="8" fill="#ddd8ce"/>
      <rect x="8" y="8" width="8" height="8" fill="#ddd8ce"/>
      <rect x="8" width="8" height="8" fill="#f3f1eb"/>
      <rect y="8" width="8" height="8" fill="#f3f1eb"/>
    </pattern>
  </defs>
  <rect width="100%" height="100%" fill="url(#bg)"/>
  <rect width="100%" height="100%" fill="url(#glow)"/>
  <rect x="0" y="0" width="${Math.round(width * 0.012)}" height="${height}" fill="${COLORS.forest}"/>
  ${accentBlock}
  <g transform="translate(${pad} ${pad})">
    <rect x="0" y="0" width="${mark}" height="${mark}" fill="none" stroke="${COLORS.champagne}" stroke-width="3" transform="translate(4 4)"/>
    <rect x="0" y="0" width="${mark}" height="${mark}" fill="none" stroke="${COLORS.forest}" stroke-width="3"/>
    <text x="${mark + 14}" y="${Math.round(mark * 0.78)}" font-family="Georgia, serif" font-size="${Math.round(mark * 0.85)}" font-weight="700" fill="${COLORS.forest}">Fayframe</text>
  </g>
  <text x="${pad}" y="${Math.round(height * 0.42)}" font-family="system-ui, sans-serif" font-size="${kickerSize}" font-weight="600" letter-spacing="0.22em" fill="${COLORS.sageDark}">${escapeXml(kicker.toUpperCase())}</text>
  <text x="${pad}" y="${Math.round(height * 0.52)}" font-family="Georgia, serif" font-size="${titleSize}" font-weight="700" fill="${COLORS.forest}">
    ${wrapTextAsTspans(headline, pad, Math.round(height * 0.52), titleSize, width - pad * 2)}
  </text>
  <text x="${pad}" y="${Math.round(height * 0.72)}" font-family="system-ui, sans-serif" font-size="${subSize}" fill="${COLORS.muted}">
    ${wrapTextAsTspans(subline, pad, Math.round(height * 0.72), subSize, width - pad * 2, 1.35)}
  </text>
  <text x="${pad}" y="${height - pad}" font-family="system-ui, sans-serif" font-size="${Math.round(subSize * 0.85)}" fill="${COLORS.sageDark}">fayframe.com</text>
</svg>`;
}

function wrapTextAsTspans(text, x, y, fontSize, maxWidth, lineHeight = 1.15) {
  const avg = fontSize * 0.52;
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length * avg > maxWidth && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines
    .map(
      (line, i) =>
        `<tspan x="${x}" y="${Math.round(y + i * fontSize * lineHeight)}">${escapeXml(line)}</tspan>`
    )
    .join("");
}

async function composeCreative({
  outPath,
  width,
  height,
  headline,
  subline,
  kicker,
  variant,
  photoPath,
  photoFit = "cover",
}) {
  const svg = Buffer.from(
    marketingSvg({ width, height, headline, subline, kicker, variant })
  );
  const base = sharp(svg).png();

  if (photoPath && existsSync(photoPath)) {
    const photoW = Math.round(width * (height / width > 1.3 ? 0.88 : 0.42));
    const photoH = Math.round(height * (height / width > 1.3 ? 0.38 : 0.62));
    const left = height / width > 1.3 ? Math.round((width - photoW) / 2) : width - photoW - Math.round(width * 0.06);
    const top = height / width > 1.3 ? Math.round(height * 0.18) : Math.round(height * 0.18);

    const photo = await sharp(photoPath)
      .resize(photoW, photoH, { fit: photoFit, position: "centre" })
      .jpeg({ quality: 90 })
      .toBuffer();

    // Soft frame
    const framed = await sharp({
      create: {
        width: photoW + 16,
        height: photoH + 16,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 1 },
      },
    })
      .composite([{ input: photo, left: 8, top: 8 }])
      .png()
      .toBuffer();

    await sharp(await base.toBuffer())
      .composite([{ input: framed, left, top }])
      .png()
      .toFile(outPath);
  } else {
    await base.toFile(outPath);
  }
}

async function appIcon(outPath, size, { rounded = false, android = false } = {}) {
  const inset = Math.round(size * 0.28);
  const stroke = Math.max(3, Math.round(size * 0.035));
  const offset = Math.round(stroke * 1.15);
  const rx = rounded ? Math.round(size * 0.22) : android ? Math.round(size * 0.18) : Math.round(size * 0.12);
  const svg = `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${rx}" fill="${COLORS.background}"/>
  <rect x="${inset + offset}" y="${inset + offset}" width="${size - inset * 2}" height="${size - inset * 2}" fill="none" stroke="${COLORS.champagne}" stroke-width="${stroke}"/>
  <rect x="${inset}" y="${inset}" width="${size - inset * 2}" height="${size - inset * 2}" fill="none" stroke="${COLORS.forest}" stroke-width="${stroke}"/>
</svg>`;
  await sharp(Buffer.from(svg)).png().toFile(outPath);
}

async function main() {
  ensureDir(join(brand, "logo"));
  ensureDir(join(brand, "icons"));
  ensureDir(join(brand, "social"));
  ensureDir(join(brand, "ads"));
  ensureDir(join(brand, "og"));
  ensureDir(join(brand, "app"));

  const logoDir = join(brand, "logo");
  const iconsDir = join(brand, "icons");

  // Logo PNG exports
  await svgToPng(join(logoDir, "logo-horizontal.svg"), join(logoDir, "logo-horizontal.png"), 1280, 256);
  await svgToPng(join(logoDir, "logo-stacked.svg"), join(logoDir, "logo-stacked.png"), 800, 640);
  await svgToPng(join(logoDir, "logo-symbol.svg"), join(logoDir, "logo-symbol.png"), 512, 512);
  await svgToPng(join(logoDir, "logo-light.svg"), join(logoDir, "logo-light.png"), 1280, 256);
  await svgToPng(join(logoDir, "logo-dark.svg"), join(logoDir, "logo-dark.png"), 1280, 256);

  // Favicons
  const favSvg = join(iconsDir, "favicon.svg");
  copyFileSync(favSvg, join(root, "public", "favicon.svg"));
  await svgToPng(favSvg, join(iconsDir, "favicon-16x16.png"), 16, 16);
  await svgToPng(favSvg, join(iconsDir, "favicon-32x32.png"), 32, 32);
  await svgToPng(favSvg, join(iconsDir, "apple-touch-icon.png"), 180, 180);
  await svgToPng(favSvg, join(iconsDir, "android-chrome-192x192.png"), 192, 192);
  await svgToPng(favSvg, join(iconsDir, "android-chrome-512x512.png"), 512, 512);

  const icoFrames = await Promise.all([
    rasterFaviconFromSvg(favSvg, 16),
    rasterFaviconFromSvg(favSvg, 32),
    rasterFaviconFromSvg(favSvg, 48),
  ]);
  const ico = pngsToIco(icoFrames);
  writeFileSync(join(iconsDir, "favicon.ico"), ico);
  // Prefer public/favicon.ico — app/favicon.ico can conflict with Next metadata routing.
  writeFileSync(join(root, "public", "favicon.ico"), ico);

  // App Router convention copies
  copyFileSync(join(iconsDir, "apple-touch-icon.png"), join(root, "app", "apple-icon.png"));
  copyFileSync(join(iconsDir, "android-chrome-192x192.png"), join(root, "app", "icon.png"));
  // Also expose /icon via public alias for metadata consumers
  copyFileSync(join(iconsDir, "android-chrome-192x192.png"), join(root, "public", "icon-192.png"));

  // App icons 1024 + variants
  await appIcon(join(brand, "app", "app-icon-1024.png"), 1024, { rounded: true });
  await appIcon(join(brand, "app", "app-icon-ios-1024.png"), 1024, { rounded: true });
  await appIcon(join(brand, "app", "app-icon-android-1024.png"), 1024, { android: true });
  await appIcon(join(brand, "app", "app-icon-pwa-512.png"), 512, { rounded: true });
  await appIcon(join(brand, "app", "app-icon-listing-512.png"), 512, { rounded: false });
  for (const s of [180, 192, 256, 384, 512]) {
    await appIcon(join(brand, "app", `app-icon-${s}.png`), s, { rounded: true });
  }

  const demos = join(root, "public", "demos");
  const photoText = join(demos, "hero-source-cream.png");
  const photoCut = join(demos, "portrait-olive-cutout.png");
  const photoSubject = join(demos, "hero-subject.png");

  const creatives = [
    {
      concept: "textbehind",
      headline: "Put bold text behind any image.",
      subline: "Subject-aware typography that sits in true depth — edit and export on any device.",
      kicker: "Text Behind Image",
      variant: "textbehind",
      photo: photoText,
      sizes: [
        ["social", "ig-feed-portrait-textbehind.png", 1080, 1350],
        ["social", "ig-square-textbehind.png", 1080, 1080],
        ["social", "ig-story-textbehind.png", 1080, 1920],
        ["social", "x-textbehind-1600x900.png", 1600, 900],
        ["social", "linkedin-textbehind-1200x627.png", 1200, 627],
        ["ads", "ad-textbehind-1200x628.png", 1200, 628],
        ["og", "og-textbehind-1200x630.png", 1200, 630],
      ],
    },
    {
      concept: "removebg",
      headline: "Remove backgrounds. Keep the creativity.",
      subline: "On-device cutouts with transparent PNG or WebP export — clean and simple.",
      kicker: "Background Remover",
      variant: "removebg",
      photo: photoCut,
      sizes: [
        ["social", "ig-feed-portrait-removebg.png", 1080, 1350],
        ["social", "ig-square-removebg.png", 1080, 1080],
        ["social", "ig-story-removebg.png", 1080, 1920],
        ["social", "x-removebg-1600x900.png", 1600, 900],
        ["social", "linkedin-removebg-1200x627.png", 1200, 627],
        ["ads", "ad-removebg-1200x628.png", 1200, 628],
        ["og", "og-removebg-1200x630.png", 1200, 630],
      ],
    },
    {
      concept: "pro",
      headline: "Unlock your creative toolkit.",
      subline: "Premium typography, advanced mask refinement, and HD export with Fayframe Pro.",
      kicker: "Fayframe Pro",
      variant: "pro",
      photo: photoSubject,
      sizes: [
        ["social", "ig-feed-portrait-pro.png", 1080, 1350],
        ["social", "ig-square-pro.png", 1080, 1080],
        ["social", "ig-story-pro.png", 1080, 1920],
        ["social", "x-pro-1600x900.png", 1600, 900],
        ["social", "linkedin-pro-1200x627.png", 1200, 627],
        ["ads", "ad-pro-1200x628.png", 1200, 628],
        ["og", "og-pro-1200x630.png", 1200, 630],
      ],
    },
    {
      concept: "brand",
      headline: "Make every frame stand out.",
      subline: "Premium creative tools for text-behind compositions and transparent cutouts.",
      kicker: "Fayframe",
      variant: "brand",
      photo: photoText,
      sizes: [
        ["social", "ig-feed-portrait-brand.png", 1080, 1350],
        ["social", "ig-square-brand.png", 1080, 1080],
        ["social", "ig-story-brand.png", 1080, 1920],
        ["social", "x-brand-1600x900.png", 1600, 900],
        ["social", "linkedin-brand-1200x627.png", 1200, 627],
        ["ads", "ad-brand-1200x628.png", 1200, 628],
        ["og", "og-default-1200x630.png", 1200, 630],
      ],
    },
  ];

  for (const c of creatives) {
    for (const [folder, name, w, h] of c.sizes) {
      const out = join(brand, folder, name);
      await composeCreative({
        outPath: out,
        width: w,
        height: h,
        headline: c.headline,
        subline: c.subline,
        kicker: c.kicker,
        variant: c.variant,
        photoPath: c.photo,
      });
    }
  }

  // Canonical OG for site root
  copyFileSync(
    join(brand, "og", "og-default-1200x630.png"),
    join(root, "public", "og-image.png")
  );

  // Public shortcuts for common icons
  copyFileSync(join(iconsDir, "apple-touch-icon.png"), join(root, "public", "apple-touch-icon.png"));
  copyFileSync(
    join(iconsDir, "android-chrome-192x192.png"),
    join(root, "public", "android-chrome-192x192.png")
  );
  copyFileSync(
    join(iconsDir, "android-chrome-512x512.png"),
    join(root, "public", "android-chrome-512x512.png")
  );

  console.log("build-brand-assets: ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
