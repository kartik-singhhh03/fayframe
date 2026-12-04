import { containFit, type ContainFit } from "@/lib/editor/geometry";

/** How the canvas bitmap is laid out inside its CSS box (object-fit: contain). */
export type CanvasDisplayFit = ContainFit & {
  imageW: number;
  imageH: number;
  containerW: number;
  containerH: number;
};

/**
 * Resolve letterboxed display of a canvas bitmap inside its layout box.
 * Uses the same containFit math as scene compose so brush + cursor stay aligned.
 */
export function getCanvasDisplayFit(
  imageW: number,
  imageH: number,
  containerW: number,
  containerH: number
): CanvasDisplayFit {
  const fit = containFit(imageW, imageH, {
    x: 0,
    y: 0,
    w: Math.max(containerW, 0.0001),
    h: Math.max(containerH, 0.0001),
  });
  return {
    ...fit,
    imageW,
    imageH,
    containerW,
    containerH,
  };
}

export function getCanvasDisplayFitFromElement(
  canvas: HTMLCanvasElement,
  rect?: DOMRectReadOnly
): CanvasDisplayFit {
  const r = rect ?? canvas.getBoundingClientRect();
  return getCanvasDisplayFit(
    canvas.width || 1,
    canvas.height || 1,
    r.width,
    r.height
  );
}

export type ImagePoint = {
  /** Image-pixel X (may be outside [0, imageW]) */
  x: number;
  /** Image-pixel Y */
  y: number;
  /** True when inside the bitmap bounds */
  inside: boolean;
  fit: CanvasDisplayFit;
};

/**
 * Map a client (viewport) pointer position to image pixels.
 * Accounts for object-fit contain letterboxing, CSS size, and any CSS
 * transforms already reflected in getBoundingClientRect().
 */
export function clientToImagePixel(
  clientX: number,
  clientY: number,
  canvas: HTMLCanvasElement,
  rect?: DOMRectReadOnly
): ImagePoint {
  const r = rect ?? canvas.getBoundingClientRect();
  const fit = getCanvasDisplayFitFromElement(canvas, r);
  const localX = clientX - r.left;
  const localY = clientY - r.top;
  const x = (localX - fit.x) / fit.scale;
  const y = (localY - fit.y) / fit.scale;
  const inside =
    x >= 0 && y >= 0 && x <= fit.imageW && y <= fit.imageH && fit.scale > 0;
  return { x, y, inside, fit };
}

/** Brush radius in CSS pixels for the cursor overlay. */
export function brushRadiusCss(brushImagePx: number, fit: CanvasDisplayFit) {
  return brushImagePx * fit.scale;
}

/**
 * Evenly spaced samples along a segment (image space) so fast strokes
 * do not leave gaps. Spacing is a fraction of the brush diameter.
 */
export function interpolateStrokePoints(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  spacing: number
): Array<{ x: number; y: number }> {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  if (!Number.isFinite(dist) || dist === 0) {
    return [{ x: x0, y: y0 }];
  }
  const step = Math.max(spacing, 0.5);
  const count = Math.max(1, Math.ceil(dist / step));
  const points: Array<{ x: number; y: number }> = [];
  for (let i = 1; i <= count; i++) {
    const t = i / count;
    points.push({
      x: x0 + (x1 - x0) * t,
      y: y0 + (y1 - y0) * t,
    });
  }
  return points;
}

/** Sensible default brush size from image dimensions (image pixels). */
export function defaultBrushSize(imageW: number, imageH: number) {
  const edge = Math.min(imageW, imageH);
  return Math.round(Math.min(120, Math.max(24, edge * 0.035)));
}
