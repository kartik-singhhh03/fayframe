import type { Rect } from "../geometry";
import { containFit } from "../geometry";
import type { BreakoutEdge } from "./types";

export function coverFit(
  imageWidth: number,
  imageHeight: number,
  box: Rect
): { x: number; y: number; w: number; h: number; scale: number } {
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

export function fitImage(
  mode: "contain" | "cover" | "fill",
  imageWidth: number,
  imageHeight: number,
  box: Rect
) {
  if (mode === "fill") {
    return { x: box.x, y: box.y, w: box.w, h: box.h, scale: 1 };
  }
  if (mode === "cover") return coverFit(imageWidth, imageHeight, box);
  return containFit(imageWidth, imageHeight, box);
}

export function breakoutEdgesFromMode(
  mode:
    | "top"
    | "bottom"
    | "left"
    | "right"
    | "top-sides"
    | "bottom-sides"
    | "all-sides"
): BreakoutEdge[] {
  switch (mode) {
    case "top":
      return ["top"];
    case "bottom":
      return ["bottom"];
    case "left":
      return ["left"];
    case "right":
      return ["right"];
    case "top-sides":
      return ["top", "left", "right"];
    case "bottom-sides":
      return ["bottom", "left", "right"];
    case "all-sides":
      return ["top", "bottom", "left", "right"];
    default:
      return ["top"];
  }
}

/**
 * Build an evenodd clip that lets the subject paint over selected frame borders
 * and beyond the card on those edges, while keeping other borders covered.
 */
export function applyBreakoutClip(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  card: Rect,
  window: Rect,
  edges: BreakoutEdge[]
) {
  const allow = new Set(edges);
  ctx.beginPath();
  ctx.rect(0, 0, canvasW, canvasH);

  const leftBand = {
    x: card.x,
    y: window.y,
    w: window.x - card.x,
    h: window.h,
  };
  const rightBand = {
    x: window.x + window.w,
    y: window.y,
    w: card.x + card.w - (window.x + window.w),
    h: window.h,
  };
  const topBand = {
    x: card.x,
    y: card.y,
    w: card.w,
    h: window.y - card.y,
  };
  const bottomBand = {
    x: card.x,
    y: window.y + window.h,
    w: card.w,
    h: card.y + card.h - (window.y + window.h),
  };

  // Punch forbidden border bands so cutout cannot cover them.
  if (!allow.has("left") && leftBand.w > 0) {
    ctx.rect(leftBand.x, leftBand.y, leftBand.w, leftBand.h);
  }
  if (!allow.has("right") && rightBand.w > 0) {
    ctx.rect(rightBand.x, rightBand.y, rightBand.w, rightBand.h);
  }
  if (!allow.has("top") && topBand.h > 0) {
    ctx.rect(topBand.x, topBand.y, topBand.w, topBand.h);
  }
  if (!allow.has("bottom") && bottomBand.h > 0) {
    ctx.rect(bottomBand.x, bottomBand.y, bottomBand.w, bottomBand.h);
  }

  // Also punch the exterior zones adjacent to locked edges so overflow stays clean.
  if (!allow.has("top")) {
    // Outside above card is fine only if top breakout — otherwise clip above card for cutout? 
    // Actually for non-top breakout we still want cutout only in window+allowed borders.
    // Exterior above card: punch it.
    ctx.rect(0, 0, canvasW, Math.max(0, card.y));
  }
  if (!allow.has("bottom")) {
    ctx.rect(0, card.y + card.h, canvasW, Math.max(0, canvasH - (card.y + card.h)));
  }
  if (!allow.has("left")) {
    ctx.rect(0, card.y, Math.max(0, card.x), card.h);
  }
  if (!allow.has("right")) {
    ctx.rect(card.x + card.w, card.y, Math.max(0, canvasW - (card.x + card.w)), card.h);
  }

  ctx.clip("evenodd");
}

export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  options?: { begin?: boolean; close?: boolean }
) {
  const radius = Math.min(r, w / 2, h / 2);
  if (options?.begin !== false) ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  if (options?.close !== false) ctx.closePath();
}

/** Fill a frame as a border ring (outer rect minus window). */
export function fillBorderFrame(
  ctx: CanvasRenderingContext2D,
  card: Rect,
  window: Rect,
  cornerRadius: number,
  fill: string
) {
  ctx.save();
  roundRectPath(ctx, card.x, card.y, card.w, card.h, cornerRadius);
  ctx.clip();
  ctx.fillStyle = fill;
  ctx.fillRect(card.x, card.y, card.w, card.h);
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "#000";
  ctx.fillRect(window.x, window.y, window.w, window.h);
  ctx.restore();
}
