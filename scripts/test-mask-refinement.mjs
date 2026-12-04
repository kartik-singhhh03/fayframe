/**
 * Unit tests for mask coordinate math, brush hardness, and edge ops.
 * Run: node scripts/test-mask-refinement.mjs
 *
 * Pure algorithms are duplicated lightly here so Node can run without a TS
 * loader. Keep in sync with lib/editor/mask-coords.ts, mask-brush.ts, mask-edges.ts.
 */

let passed = 0;
let failed = 0;

function assert(cond, msg) {
  if (cond) {
    passed += 1;
  } else {
    failed += 1;
    console.error("FAIL:", msg);
  }
}

function almostEqual(a, b, eps = 1e-6) {
  return Math.abs(a - b) <= eps;
}

// --- containFit (from geometry.ts) ---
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

function getCanvasDisplayFit(imageW, imageH, containerW, containerH) {
  return {
    ...containFit(imageW, imageH, {
      x: 0,
      y: 0,
      w: Math.max(containerW, 0.0001),
      h: Math.max(containerH, 0.0001),
    }),
    imageW,
    imageH,
    containerW,
    containerH,
  };
}

function clientToImage(clientX, clientY, imageW, imageH, rect) {
  const fit = getCanvasDisplayFit(imageW, imageH, rect.width, rect.height);
  const localX = clientX - rect.left;
  const localY = clientY - rect.top;
  const x = (localX - fit.x) / fit.scale;
  const y = (localY - fit.y) / fit.scale;
  return { x, y, fit };
}

function interpolateStrokePoints(x0, y0, x1, y1, spacing) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  if (!Number.isFinite(dist) || dist === 0) return [{ x: x0, y: y0 }];
  const step = Math.max(spacing, 0.5);
  const count = Math.max(1, Math.ceil(dist / step));
  const points = [];
  for (let i = 1; i <= count; i++) {
    const t = i / count;
    points.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t });
  }
  return points;
}

function hardCoreRadius(outerRadius, hardness) {
  const h = Math.max(0, Math.min(100, hardness)) / 100;
  return Math.max(0, outerRadius * h);
}

function hardnessToSoftFalloff(hardness) {
  return (100 - Math.max(0, Math.min(100, hardness))) / 100;
}

function cursorRingRadii(brushImagePx, hardness, scale) {
  const outer = brushImagePx * scale;
  const inner = hardCoreRadius(brushImagePx, hardness) * scale;
  return { outer, inner };
}

// --- Edge ops ---
function idx(x, y, w) {
  return (y * w + x) * 4;
}

function makeBuffer(w, h, fillA = 0) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = 200;
    data[i * 4 + 1] = 100;
    data[i * 4 + 2] = 50;
    data[i * 4 + 3] = fillA;
  }
  return { data, width: w, height: h };
}

function invertMask(src) {
  const data = new Uint8ClampedArray(src.data);
  for (let i = 3; i < data.length; i += 4) data[i] = 255 - data[i];
  return { data, width: src.width, height: src.height };
}

function morphAlpha(src, radius, mode) {
  const r = Math.max(0, Math.min(16, Math.round(radius)));
  const { width: w, height: h, data } = src;
  const out = {
    width: w,
    height: h,
    data: new Uint8ClampedArray(data),
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let best = mode === "dilate" ? 0 : 255;
      let br = data[idx(x, y, w)];
      let bg = data[idx(x, y, w) + 1];
      let bb = data[idx(x, y, w) + 2];
      for (let dy = -r; dy <= r; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > r * r) continue;
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          const a = data[idx(xx, yy, w) + 3];
          if (mode === "dilate") {
            if (a > best) {
              best = a;
              br = data[idx(xx, yy, w)];
              bg = data[idx(xx, yy, w) + 1];
              bb = data[idx(xx, yy, w) + 2];
            }
          } else if (a < best) {
            best = a;
          }
        }
      }
      const oi = idx(x, y, w);
      out.data[oi + 3] = best;
      if (mode === "dilate" && best > data[oi + 3]) {
        out.data[oi] = br;
        out.data[oi + 1] = bg;
        out.data[oi + 2] = bb;
      }
    }
  }
  return out;
}

console.log("mask-refinement tests\n");

// 1. Letterbox portrait in wide box — center maps to image center
{
  const imageW = 400;
  const imageH = 800;
  const rect = { left: 0, top: 0, width: 800, height: 400 };
  const fit = getCanvasDisplayFit(imageW, imageH, rect.width, rect.height);
  assert(almostEqual(fit.scale, 0.5), "portrait-in-wide scale 0.5");
  assert(almostEqual(fit.x, 300), "portrait letterbox x offset 300");
  const mid = clientToImage(400, 200, imageW, imageH, rect);
  assert(almostEqual(mid.x, 200, 0.5), "center X → image 200");
  assert(almostEqual(mid.y, 400, 0.5), "center Y → image 400");
}

// 2. Landscape in tall box
{
  const imageW = 800;
  const imageH = 400;
  const rect = { left: 10, top: 20, width: 200, height: 400 };
  const mid = clientToImage(110, 220, imageW, imageH, rect);
  assert(almostEqual(mid.x, 400, 1), "landscape center X");
  assert(almostEqual(mid.y, 200, 1), "landscape center Y");
}

// 3. Cursor diameter matches brush × scale at several zooms
{
  for (const scale of [0.5, 0.75, 1, 1.5, 2]) {
    const brush = 41;
    const rings = cursorRingRadii(brush, 100, scale);
    assert(
      almostEqual(rings.outer, brush * scale),
      `cursor outer @ scale ${scale} = ${brush * scale}`
    );
    assert(
      almostEqual(rings.inner, brush * scale),
      `hard brush inner == outer @ ${scale}`
    );
  }
}

// 4. Soft hardness shrinks inner ring
{
  const rings = cursorRingRadii(40, 50, 1);
  assert(almostEqual(rings.inner, 20), "50% hardness → inner half");
  assert(almostEqual(hardnessToSoftFalloff(100), 0), "100% hardness → soft 0");
  assert(almostEqual(hardnessToSoftFalloff(0), 1), "0% hardness → soft 1");
}

// 5. Stroke interpolation fills gaps
{
  const pts = interpolateStrokePoints(0, 0, 100, 0, 10);
  assert(pts.length === 10, `interp length 10 got ${pts.length}`);
  assert(almostEqual(pts[pts.length - 1].x, 100), "interp ends at x=100");
}

// 6. Invert mask
{
  const buf = makeBuffer(4, 4, 255);
  buf.data[3] = 0;
  const inv = invertMask(buf);
  assert(inv.data[3] === 255, "invert 0→255");
  assert(inv.data[7] === 0, "invert 255→0");
}

// 7. Expand increases alpha footprint
{
  const buf = makeBuffer(9, 9, 0);
  buf.data[idx(4, 4, 9) + 3] = 255;
  const expanded = morphAlpha(buf, 2, "dilate");
  assert(expanded.data[idx(4, 4, 9) + 3] === 255, "center stays opaque");
  assert(expanded.data[idx(6, 4, 9) + 3] === 255, "dilate reaches +2x");
  assert(expanded.data[idx(0, 0, 9) + 3] === 0, "far corner still empty");
}

// 8. Contract shrinks a solid disk
{
  const buf = makeBuffer(9, 9, 0);
  for (let y = 1; y <= 7; y++) {
    for (let x = 1; x <= 7; x++) {
      buf.data[idx(x, y, 9) + 3] = 255;
    }
  }
  const contracted = morphAlpha(buf, 2, "erode");
  assert(contracted.data[idx(1, 1, 9) + 3] === 0, "disk corner eroded");
  assert(contracted.data[idx(4, 4, 9) + 3] === 255, "disk center survives erode 2");
}

// 9. Image size fixtures — mapping stays finite
{
  for (const [w, h] of [
    [400, 400],
    [1080, 1080],
    [2048, 2048],
    [4000, 3000],
  ]) {
    const rect = { left: 0, top: 0, width: 390, height: 500 };
    const p = clientToImage(195, 250, w, h, rect);
    assert(Number.isFinite(p.x) && Number.isFinite(p.y), `finite map ${w}x${h}`);
    assert(p.fit.scale > 0, `positive scale ${w}x${h}`);
  }
}

// 10. Phone preview widths
{
  for (const width of [320, 390]) {
    const fit = getCanvasDisplayFit(1600, 2400, width, 480);
    const rings = cursorRingRadii(41, 88, fit.scale);
    assert(rings.outer > 0 && rings.outer < width, `phone cursor fits ${width}`);
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
