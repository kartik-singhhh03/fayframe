/**
 * Local mask edge operations (no re-segmentation).
 * Operate on RGBA ImageData-like buffers: alpha is the mask.
 */

export type RgbaBuffer = {
  data: Uint8ClampedArray;
  width: number;
  height: number;
};

function idx(x: number, y: number, w: number) {
  return (y * w + x) * 4;
}

function cloneBuffer(src: RgbaBuffer): RgbaBuffer {
  return {
    width: src.width,
    height: src.height,
    data: new Uint8ClampedArray(src.data),
  };
}

/** Box-blur alpha only; RGB unchanged. radius in pixels (1–8 typical). */
export function smoothMaskEdges(src: RgbaBuffer, radius = 1): RgbaBuffer {
  const r = Math.max(0, Math.min(8, Math.round(radius)));
  if (r === 0) return cloneBuffer(src);
  const { width: w, height: h, data } = src;
  const out = cloneBuffer(src);
  const tmp = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      let count = 0;
      for (let dy = -r; dy <= r; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -r; dx <= r; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          sum += data[idx(xx, yy, w) + 3];
          count++;
        }
      }
      tmp[y * w + x] = count ? sum / count : data[idx(x, y, w) + 3];
    }
  }

  for (let i = 0; i < w * h; i++) {
    out.data[i * 4 + 3] = Math.round(tmp[i]);
  }
  return out;
}

/**
 * Feather: expand soft alpha around the silhouette without blurring solid interior.
 * Amount 0–8 px. Uses distance-like soft dilation of alpha.
 */
export function featherMaskEdges(src: RgbaBuffer, amount = 2): RgbaBuffer {
  const a = Math.max(0, Math.min(12, Math.round(amount)));
  if (a === 0) return cloneBuffer(src);
  // Soft dilate then blend with original so interior stays sharp
  const dilated = morphAlpha(src, a, "dilate");
  const out = cloneBuffer(src);
  const { width: w, height: h, data } = src;
  for (let i = 0; i < w * h; i++) {
    const oA = data[i * 4 + 3];
    const dA = dilated.data[i * 4 + 3];
    // Only raise alpha in fringe (was low, dilated higher)
    if (oA < 250 && dA > oA) {
      const t = Math.min(1, (dA - oA) / 255);
      out.data[i * 4 + 3] = Math.round(oA + (dA - oA) * (0.55 + 0.35 * t));
      // Keep RGB from original; if original was fully transparent, take dilated RGB
      if (oA < 8) {
        out.data[i * 4] = dilated.data[i * 4];
        out.data[i * 4 + 1] = dilated.data[i * 4 + 1];
        out.data[i * 4 + 2] = dilated.data[i * 4 + 2];
      }
    }
  }
  return out;
}

export type MorphMode = "dilate" | "erode";

/** Morphological dilate/erode on alpha; RGB copied from nearest opaque sample. */
export function morphAlpha(
  src: RgbaBuffer,
  radius: number,
  mode: MorphMode
): RgbaBuffer {
  const r = Math.max(0, Math.min(16, Math.round(radius)));
  if (r === 0) return cloneBuffer(src);
  const { width: w, height: h, data } = src;
  const out = cloneBuffer(src);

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

export function expandMask(src: RgbaBuffer, pixels = 2) {
  return morphAlpha(src, pixels, "dilate");
}

export function contractMask(src: RgbaBuffer, pixels = 2) {
  return morphAlpha(src, pixels, "erode");
}

/** Invert alpha channel; RGB unchanged. */
export function invertMask(src: RgbaBuffer): RgbaBuffer {
  const out = cloneBuffer(src);
  for (let i = 3; i < out.data.length; i += 4) {
    out.data[i] = 255 - out.data[i];
  }
  return out;
}

/**
 * Edge colour decontamination: for semi-transparent fringe pixels, replace RGB
 * with a weighted average of more-opaque neighbours so matte colour does not
 * tint transparent PNG edges. Interior (high alpha) is left alone.
 *
 * Returns null if the buffer is empty / invalid (caller should skip).
 */
export function decontaminateEdgeColour(
  src: RgbaBuffer,
  options?: { fringeMin?: number; fringeMax?: number; sampleMin?: number }
): RgbaBuffer | null {
  const { width: w, height: h, data } = src;
  if (w < 2 || h < 2) return null;
  const fringeMin = options?.fringeMin ?? 8;
  const fringeMax = options?.fringeMax ?? 230;
  const sampleMin = options?.sampleMin ?? 200;
  const out = cloneBuffer(src);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = idx(x, y, w);
      const a = data[i + 3];
      if (a <= fringeMin || a >= fringeMax) continue;

      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let weight = 0;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (dx === 0 && dy === 0) continue;
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const ni = idx(xx, yy, w);
          const na = data[ni + 3];
          if (na < sampleMin) continue;
          const ww = na / 255;
          rSum += data[ni] * ww;
          gSum += data[ni + 1] * ww;
          bSum += data[ni + 2] * ww;
          weight += ww;
        }
      }
      if (weight < 0.01) continue;
      out.data[i] = Math.round(rSum / weight);
      out.data[i + 1] = Math.round(gSum / weight);
      out.data[i + 2] = Math.round(bSum / weight);
      // Keep original alpha
    }
  }
  return out;
}

export type EdgePresetId =
  | "fine-hair"
  | "smooth-portrait"
  | "sharp-object"
  | "product-edge";

export const EDGE_PRESETS: Array<{
  id: EdgePresetId;
  label: string;
  description: string;
  /** Applied in order; local only — never re-segments. */
  steps: Array<
    | { op: "smooth"; radius: number }
    | { op: "feather"; amount: number }
    | { op: "expand"; pixels: number }
    | { op: "contract"; pixels: number }
    | { op: "decontaminate" }
  >;
}> = [
  {
    id: "fine-hair",
    label: "Fine Hair",
    description: "Light feather + fringe clean for wispy hair. Not perfect on every photo.",
    steps: [
      { op: "feather", amount: 1 },
      { op: "decontaminate" },
    ],
  },
  {
    id: "smooth-portrait",
    label: "Smooth Portrait",
    description: "Gentle edge smooth for faces and clothing. May soften micro-detail.",
    steps: [
      { op: "smooth", radius: 1 },
      { op: "feather", amount: 2 },
      { op: "decontaminate" },
    ],
  },
  {
    id: "sharp-object",
    label: "Sharp Object",
    description: "Slight contract then crisp edge for hard product shapes.",
    steps: [
      { op: "contract", pixels: 1 },
      { op: "smooth", radius: 1 },
    ],
  },
  {
    id: "product-edge",
    label: "Product Edge",
    description: "Expand slightly, feather, and clean fringe for catalog cutouts.",
    steps: [
      { op: "expand", pixels: 1 },
      { op: "feather", amount: 1 },
      { op: "decontaminate" },
    ],
  },
];

export function applyEdgePreset(src: RgbaBuffer, id: EdgePresetId): RgbaBuffer {
  const preset = EDGE_PRESETS.find((p) => p.id === id);
  if (!preset) return cloneBuffer(src);
  let cur = cloneBuffer(src);
  for (const step of preset.steps) {
    if (step.op === "smooth") cur = smoothMaskEdges(cur, step.radius);
    else if (step.op === "feather") cur = featherMaskEdges(cur, step.amount);
    else if (step.op === "expand") cur = expandMask(cur, step.pixels);
    else if (step.op === "contract") cur = contractMask(cur, step.pixels);
    else if (step.op === "decontaminate") {
      cur = decontaminateEdgeColour(cur) ?? cur;
    }
  }
  return cur;
}

export function imageDataToBuffer(imageData: ImageData): RgbaBuffer {
  return {
    data: new Uint8ClampedArray(imageData.data),
    width: imageData.width,
    height: imageData.height,
  };
}

export function bufferToImageData(
  buf: RgbaBuffer,
  ctor: typeof ImageData = ImageData
): ImageData {
  return new ctor(buf.data, buf.width, buf.height);
}
