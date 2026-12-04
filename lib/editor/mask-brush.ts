/**
 * Local alpha brush stamps for mask refine.
 * Hardness 0–100: 100 = crisp hard edge, 0 = fully feathered soft edge.
 * Softness is derived as (100 - hardness) / 100 for radial falloff.
 */

export type BrushMode = "erase" | "restore";

export const BRUSH_SIZE_PRESETS = [12, 24, 41, 80, 120] as const;

export const DEFAULT_HARDNESS = 88;

/** Convert UI hardness (0–100) to soft falloff amount (0–1). */
export function hardnessToSoftFalloff(hardness: number): number {
  const h = Math.max(0, Math.min(100, hardness));
  return (100 - h) / 100;
}

/**
 * Inner radius (full strength) as a fraction of outer radius.
 * Hardness 100 → inner = outer (crisp). Hardness 0 → inner ≈ 0.
 */
export function hardCoreRadius(outerRadius: number, hardness: number): number {
  const h = Math.max(0, Math.min(100, hardness)) / 100;
  return Math.max(0, outerRadius * h);
}

function stampSoftCircle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  hardness: number
) {
  const inner = hardCoreRadius(radius, hardness);
  const gradient = ctx.createRadialGradient(x, y, inner, x, y, Math.max(radius, 0.0001));
  gradient.addColorStop(0, "rgba(0,0,0,1)");
  // Soft edge: ease toward transparent
  if (hardness >= 99.5) {
    gradient.addColorStop(1, "rgba(0,0,0,1)");
  } else {
    gradient.addColorStop(0.85, "rgba(0,0,0,0.55)");
    gradient.addColorStop(1, "rgba(0,0,0,0)");
  }
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Apply one brush stamp in image-pixel space on the working cutout canvas.
 * Erase uses destination-out with a soft radial alpha.
 * Restore redraws the original cutout through a soft circular mask.
 */
export function stampBrush(
  ctx: CanvasRenderingContext2D,
  options: {
    x: number;
    y: number;
    radius: number;
    hardness: number;
    mode: BrushMode;
    base: CanvasImageSource;
    canvasW: number;
    canvasH: number;
  }
) {
  const { x, y, radius, hardness, mode, base, canvasW, canvasH } = options;
  if (!(radius > 0) || !Number.isFinite(x) || !Number.isFinite(y)) return;

  if (mode === "erase") {
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    stampSoftCircle(ctx, x, y, radius, hardness);
    ctx.restore();
    return;
  }

  // Restore: soft-mask a patch of the original cutout onto the working canvas.
  const size = Math.ceil(radius * 2 + 2);
  const left = Math.floor(x - radius - 1);
  const top = Math.floor(y - radius - 1);
  const off = document.createElement("canvas");
  off.width = size;
  off.height = size;
  const octx = off.getContext("2d");
  if (!octx) return;

  octx.clearRect(0, 0, size, size);
  octx.drawImage(base, left, top, size, size, 0, 0, size, size);
  octx.globalCompositeOperation = "destination-in";
  stampSoftCircle(octx, x - left, y - top, radius, hardness);

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  // Clip to canvas bounds implicitly via drawImage destination
  void canvasW;
  void canvasH;
  ctx.drawImage(off, left, top);
  ctx.restore();
}

/** Cursor ring geometry for overlay (CSS px). */
export function cursorRingRadii(
  brushImagePx: number,
  hardness: number,
  scale: number
) {
  const outer = brushImagePx * scale;
  const inner = hardCoreRadius(brushImagePx, hardness) * scale;
  return { outer, inner };
}
