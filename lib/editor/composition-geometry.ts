/**
 * Shared composition geometry for preview + export.
 *
 * Design rule: `TextSet.fontSize` is authored relative to a 1080px-wide stage.
 * Positions (`left`/`top`) are percentages of the composition stage (same for
 * preview canvas and export canvas). Output resizing uses FIT (contain) by
 * default so changing export dimensions never silently zooms/crops.
 */

import type { ImageViewport, TextSet } from "./types";
import { DEFAULT_IMAGE_VIEWPORT } from "./types";
import { containFit, type Rect } from "./geometry";

/** Authoring reference width — fontSize 1080 ≈ full stage width. */
export const DESIGN_WIDTH = 1080;

/** Hard ceiling for canvas backing stores (browser + memory safety). */
export const MAX_CANVAS_EDGE = 8192;

export type FitMode = "contain" | "cover";

export interface CompositionSnapshot {
  revision: number;
  backgroundSrc: string;
  foregroundSrc: string | null;
  textSets: TextSet[];
  viewport: ImageViewport;
  showBefore?: boolean;
}

export function captureCompositionSnapshot(input: {
  backgroundSrc: string;
  foregroundSrc: string | null;
  textSets: TextSet[];
  viewport?: ImageViewport;
  showBefore?: boolean;
  revision?: number;
}): CompositionSnapshot {
  return {
    revision: input.revision ?? Date.now(),
    backgroundSrc: input.backgroundSrc,
    foregroundSrc: input.foregroundSrc,
    textSets: input.textSets.map((t) => ({ ...t })),
    viewport: { ...DEFAULT_IMAGE_VIEWPORT, ...(input.viewport || {}) },
    showBefore: input.showBefore,
  };
}

/** Clamp edge crop fractions used by preview + compose. */
export function clampCrop(v: number) {
  return Math.max(0, Math.min(0.35, v));
}

export function croppedSourceSize(
  srcW: number,
  srcH: number,
  viewport: ImageViewport
): { cropX: number; cropY: number; cropW: number; cropH: number } {
  const cL = clampCrop(viewport.cropLeft || 0);
  const cR = clampCrop(viewport.cropRight || 0);
  const cT = clampCrop(viewport.cropTop || 0);
  const cB = clampCrop(viewport.cropBottom || 0);
  const cropX = srcW * cL;
  const cropY = srcH * cT;
  const cropW = Math.max(1, srcW * (1 - cL - cR));
  const cropH = Math.max(1, srcH * (1 - cT - cB));
  return { cropX, cropY, cropW, cropH };
}

/**
 * Map cropped source size → composition stage pixels.
 * Optional maxEdge downscales uniformly (preview) without changing layout ratios.
 */
export function compositionStageSize(
  cropW: number,
  cropH: number,
  maxEdge: number = MAX_CANVAS_EDGE
): { width: number; height: number; scale: number } {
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

/** Typography size in CSS/canvas px for a given stage width. */
export function textFontSizePx(fontSize: number, stageWidth: number): number {
  return Math.max(1, (fontSize / DESIGN_WIDTH) * Math.max(1, stageWidth));
}

/** Letter-spacing scales with stage so preview/export stay proportional. */
export function textLetterSpacingPx(
  letterSpacing: number,
  stageWidth: number
): number {
  return (letterSpacing / DESIGN_WIDTH) * Math.max(1, stageWidth);
}

export function textStrokeWidthPx(
  strokeWidth: number,
  stageWidth: number
): number {
  return (strokeWidth / DESIGN_WIDTH) * Math.max(1, stageWidth);
}

export function textShadowSizePx(
  shadowSize: number,
  stageWidth: number
): number {
  return (shadowSize / DESIGN_WIDTH) * Math.max(1, stageWidth);
}

/** Percentage → stage pixel center for a text layer. */
export function textAnchorPx(
  textSet: Pick<TextSet, "left" | "top">,
  stageWidth: number,
  stageHeight: number
): { x: number; y: number } {
  return {
    x: (stageWidth * (textSet.left + 50)) / 100,
    y: (stageHeight * (50 - textSet.top)) / 100,
  };
}

export function coverFit(imageWidth: number, imageHeight: number, box: Rect) {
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

/**
 * Place a source rectangle into a destination box.
 * Default FIT (contain) — never silent zoom/crop.
 */
export function fitSourceToDest(
  srcW: number,
  srcH: number,
  destW: number,
  destH: number,
  mode: FitMode = "contain"
): { dx: number; dy: number; dw: number; dh: number; scale: number } {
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

export function resolveExportDimensions(options: {
  composedW: number;
  composedH: number;
  sizeId: string;
  sizeWidth: number;
  sizeHeight: number;
  customWidth?: number;
  customHeight?: number;
}): { width: number; height: number } {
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

  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width < 1 ||
    height < 1
  ) {
    throw new Error("Invalid export dimensions.");
  }
  if (width > MAX_CANVAS_EDGE || height > MAX_CANVAS_EDGE) {
    throw new Error(
      `Export size ${width}×${height} exceeds the ${MAX_CANVAS_EDGE}px canvas limit on this device.`
    );
  }
  return {
    width: Math.max(64, width),
    height: Math.max(64, height),
  };
}
