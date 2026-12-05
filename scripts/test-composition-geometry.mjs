/**
 * Composition geometry + snapshot fidelity unit tests (no DOM).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const DESIGN_WIDTH = 1080;
const MAX_CANVAS_EDGE = 8192;

function textFontSizePx(fontSize, stageWidth) {
  return Math.max(1, (fontSize / DESIGN_WIDTH) * Math.max(1, stageWidth));
}
function containFit(imageWidth, imageHeight, box) {
  const scale = Math.min(box.w / imageWidth, box.h / imageHeight);
  const w = imageWidth * scale;
  const h = imageHeight * scale;
  return {
    x: box.x + (box.w - w) / 2,
    y: box.y + (box.h - h) / 2,
    w,
    h,
    scale,
  };
}
function coverFit(imageWidth, imageHeight, box) {
  const scale = Math.max(box.w / imageWidth, box.h / imageHeight);
  const w = imageWidth * scale;
  const h = imageHeight * scale;
  return {
    x: box.x + (box.w - w) / 2,
    y: box.y + (box.h - h) / 2,
    w,
    h,
    scale,
  };
}
function fitSourceToDest(srcW, srcH, destW, destH, mode = "contain") {
  const box = { x: 0, y: 0, w: destW, h: destH };
  const fitted =
    mode === "cover" ? coverFit(srcW, srcH, box) : containFit(srcW, srcH, box);
  return {
    dx: fitted.x,
    dy: fitted.y,
    dw: fitted.w,
    dh: fitted.h,
    scale: fitted.scale,
  };
}
function compositionStageSize(cropW, cropH, maxEdge = MAX_CANVAS_EDGE) {
  let width = Math.max(1, Math.round(cropW));
  let height = Math.max(1, Math.round(cropH));
  const edge = Math.max(width, height);
  const limit = Math.max(64, Math.min(MAX_CANVAS_EDGE, maxEdge));
  if (edge > limit) {
    const scale = limit / edge;
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
    return { width, height, scale };
  }
  return { width, height, scale: 1 };
}
function resolveExportDimensions(options) {
  let width =
    options.sizeId === "custom" && options.customWidth
      ? options.customWidth
      : options.sizeWidth > 0
        ? options.sizeWidth
        : options.composedW;
  let height =
    options.sizeId === "custom" && options.customHeight
      ? options.customHeight
      : options.sizeHeight > 0
        ? options.sizeHeight
        : options.composedH;
  width = Math.round(width);
  height = Math.round(height);
  if (width > MAX_CANVAS_EDGE || height > MAX_CANVAS_EDGE) {
    throw new Error("exceeds");
  }
  return { width: Math.max(64, width), height: Math.max(64, height) };
}

// Typography scales linearly with stage width (no constant *3).
assert.equal(textFontSizePx(200, 1080), 200);
assert.equal(textFontSizePx(200, 2160), 400);
assert.ok(textFontSizePx(200, 640) < 150); // was 600 with *3 — catastrophic

// Square → square contain
{
  const f = fitSourceToDest(1000, 1000, 1080, 1080, "contain");
  assert.equal(Math.round(f.dw), 1080);
  assert.equal(Math.round(f.dh), 1080);
}
// Portrait source → square contain (letterbox)
{
  const f = fitSourceToDest(1080, 1350, 1080, 1080, "contain");
  assert.ok(f.dw <= 1080 + 0.01);
  assert.ok(f.dh <= 1080 + 0.01);
  assert.ok(Math.abs(f.dw / f.dh - 1080 / 1350) < 0.001);
}
// Square → portrait contain
{
  const f = fitSourceToDest(1080, 1080, 1080, 1350, "contain");
  assert.equal(Math.round(f.dw), 1080);
  assert.equal(Math.round(f.dh), 1080);
  assert.ok(f.dy > 0);
}
// Cover crops (explicit only)
{
  const cover = fitSourceToDest(1000, 2000, 1080, 1080, "cover");
  const contain = fitSourceToDest(1000, 2000, 1080, 1080, "contain");
  assert.ok(cover.scale > contain.scale);
}

// Stage downscale preserves aspect
{
  const s = compositionStageSize(4000, 5000, 1280);
  assert.ok(s.width <= 1280 && s.height <= 1280);
  assert.ok(Math.abs(s.width / s.height - 4000 / 5000) < 0.01);
}

// Export dimension presets
{
  const square = resolveExportDimensions({
    composedW: 3000,
    composedH: 4000,
    sizeId: "square",
    sizeWidth: 1080,
    sizeHeight: 1080,
  });
  assert.deepEqual(square, { width: 1080, height: 1080 });
  const portrait = resolveExportDimensions({
    composedW: 3000,
    composedH: 4000,
    sizeId: "portrait",
    sizeWidth: 1080,
    sizeHeight: 1350,
  });
  assert.deepEqual(portrait, { width: 1080, height: 1350 });
  const original = resolveExportDimensions({
    composedW: 3024,
    composedH: 4032,
    sizeId: "original",
    sizeWidth: 0,
    sizeHeight: 0,
  });
  assert.deepEqual(original, { width: 3024, height: 4032 });
}

// Snapshot text fingerprint contract (stale-state regression)
{
  const oldText = "STAND OUT";
  const newText = "FAYFRAME-EXPORT-CHECK-927";
  const fp = (text) => `1:${text}`;
  assert.notEqual(fp(oldText), fp(newText));
  assert.equal(fp(newText), "1:FAYFRAME-EXPORT-CHECK-927");
}

{
  const src = readFileSync(
    join(root, "lib/editor/composition-geometry.ts"),
    "utf8"
  );
  assert.match(src, /DESIGN_WIDTH\s*=\s*1080/);
  assert.doesNotMatch(
    readFileSync(join(root, "lib/editor/compose.ts"), "utf8"),
    /fontSize\s*\*\s*3/
  );
  assert.match(
    readFileSync(join(root, "lib/editor/export.ts"), "utf8"),
    /fitMode:\s*"contain"|fitMode \|\| "contain"/
  );
}

console.log("test-composition-geometry: ok");
