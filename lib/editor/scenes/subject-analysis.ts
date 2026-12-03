import type { BreakoutEdge, BreakoutMode } from "../scene-graph/types";
import { breakoutEdgesFromMode } from "../scene-graph/geometry";
import type { Rect } from "../geometry";
import { containFit } from "../geometry";

export interface SubjectBounds {
  /** Normalized bbox in image space (0–1). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Fraction of pixels that are opaque enough to count as subject. */
  coverage: number;
  /** Rough contact with image edges (0–1 strip). */
  touchesTop: boolean;
  touchesBottom: boolean;
  touchesLeft: boolean;
  touchesRight: boolean;
}

export interface HeldSuitability {
  suitable: boolean;
  reason: string;
  /** Heuristic: close headshot filling the frame. */
  isCloseHeadshot: boolean;
  suggestVariant: "floating" | "portrait";
}

export interface BreakoutLayout {
  subjectScale: number;
  subjectOffsetX: number;
  subjectOffsetY: number;
  breakout: BreakoutMode;
  /** Estimated fraction of subject area above the window top (0–1). */
  estimatedTopBreakout: number;
}

const ALPHA_THRESHOLD = 24;

/**
 * Measure opaque subject bounds from a cutout image (alpha channel).
 */
export function analyzeSubjectBounds(
  cutout: HTMLImageElement
): SubjectBounds | null {
  const w = cutout.naturalWidth || cutout.width;
  const h = cutout.naturalHeight || cutout.height;
  if (!w || !h) return null;

  const canvas = document.createElement("canvas");
  // Downsample for speed while keeping geometry stable.
  const maxSide = 256;
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(cutout, 0, 0, cw, ch);
  const data = ctx.getImageData(0, 0, cw, ch).data;

  let minX = cw;
  let minY = ch;
  let maxX = -1;
  let maxY = -1;
  let count = 0;
  let topHits = 0;
  let bottomHits = 0;
  let leftHits = 0;
  let rightHits = 0;
  const edge = Math.max(2, Math.round(Math.min(cw, ch) * 0.02));

  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const a = data[(y * cw + x) * 4 + 3];
      if (a < ALPHA_THRESHOLD) continue;
      count++;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      if (y < edge) topHits++;
      if (y >= ch - edge) bottomHits++;
      if (x < edge) leftHits++;
      if (x >= cw - edge) rightHits++;
    }
  }

  if (maxX < 0 || count === 0) return null;

  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const area = bw * bh;
  const edgeBudget = Math.max(1, edge * Math.max(bw, bh));

  return {
    x: minX / cw,
    y: minY / ch,
    w: bw / cw,
    h: bh / ch,
    coverage: count / (cw * ch),
    touchesTop: topHits > edgeBudget * 0.08,
    touchesBottom: bottomHits > edgeBudget * 0.08,
    touchesLeft: leftHits > edgeBudget * 0.05,
    touchesRight: rightHits > edgeBudget * 0.05,
  };
}

/**
 * Held / portal needs room below the face for a frame window.
 * Close headshots (face fills most of the frame) are unsuitable.
 */
export function evaluateHeldSuitability(
  bounds: SubjectBounds | null
): HeldSuitability {
  if (!bounds) {
    return {
      suitable: false,
      reason:
        "Could not measure the subject mask. Try Floating Polaroid or re-upload a clearer photo.",
      isCloseHeadshot: false,
      suggestVariant: "floating",
    };
  }

  const topGap = bounds.y;
  const bottomExtent = bounds.y + bounds.h;
  const fillsVertically = bounds.h > 0.72 && topGap < 0.12;
  const littleBelowFace = bottomExtent < 0.78 && topGap < 0.1;
  const isCloseHeadshot =
    fillsVertically ||
    (topGap < 0.08 && bounds.h > 0.65 && !bounds.touchesBottom);

  if (isCloseHeadshot || littleBelowFace) {
    return {
      suitable: false,
      reason:
        "Held Polaroid needs a waist-up or full-body photo. This looks like a close headshot — the frame would cut across the face. Use Floating or Pop-Out Portrait instead.",
      isCloseHeadshot: true,
      suggestVariant: "floating",
    };
  }

  if (!bounds.touchesBottom && bottomExtent < 0.85 && bounds.h < 0.55) {
    return {
      suitable: false,
      reason:
        "Subject does not reach the lower part of the photo. Held works best when legs or torso can exit the bottom of the frame.",
      isCloseHeadshot: false,
      suggestVariant: "portrait",
    };
  }

  return {
    suitable: true,
    reason: "Subject framing looks suitable for a portal / bottom breakout.",
    isCloseHeadshot: false,
    suggestVariant: "floating",
  };
}

/**
 * Auto-tune scale/offset so ~15–25% of the subject extends past breakout edges.
 * Preserves contain-fit alignment between original and cutout (shared transform).
 */
export function computeBreakoutLayout(options: {
  imageW: number;
  imageH: number;
  window: Rect;
  bounds: SubjectBounds;
  preferredBreakout: BreakoutMode;
  /** Soft clamp — user controls still apply after this as multipliers. */
  baseScale?: number;
  userScale: number;
  userOffsetX: number;
  userOffsetY: number;
}): BreakoutLayout {
  const {
    imageW,
    imageH,
    window,
    bounds,
    preferredBreakout,
    userScale,
    userOffsetX,
    userOffsetY,
  } = options;

  const edges = breakoutEdgesFromMode(preferredBreakout);
  let breakout: BreakoutMode = preferredBreakout;

  // Prefer sides when the mask is wide / touches left or right.
  if (
    (bounds.touchesLeft || bounds.touchesRight || bounds.w > 0.7) &&
    edges.includes("top") &&
    !edges.includes("left")
  ) {
    breakout = "top-sides";
  }

  // Base contain fit into the window (scale=1, no offset).
  const base = containFit(imageW, imageH, window);

  // Subject bbox in canvas space at base fit.
  const sub = {
    x: base.x + bounds.x * base.w,
    y: base.y + bounds.y * base.h,
    w: bounds.w * base.w,
    h: bounds.h * base.h,
  };

  const targetBreakFraction = 0.2; // ~20% of subject height past the top
  let autoScale = options.baseScale ?? 1.12;
  let autoOffsetY = 0;
  let autoOffsetX = 0;

  if (edges.includes("top") || breakout === "top-sides" || breakout === "all-sides") {
    // After scale S around window center and offset (ox, oy):
    // subjectTop ≈ cy + (sub.y + sub.h/2 - cy) * S - sub.h*S/2 + oy
    // Simpler iterative goal: lift so top of subject is above window.y by targetBreakFraction * subjectH
    const wantTop = window.y - targetBreakFraction * sub.h;
    // With scale around window center:
    const cx = window.x + window.w / 2;
    const cy = window.y + window.h / 2;

    // Choose scale so subject is large enough that breakout band is visible
    // and still ~70%+ of subject remains in/near the window.
    const minScaleForBreakout =
      sub.h > 1 ? (window.h * 0.55) / (sub.h * 0.8) : 1.15;
    autoScale = Math.min(1.45, Math.max(1.08, minScaleForBreakout));

    const scaledTop =
      cy + (sub.y - cy) * autoScale;
    autoOffsetY = wantTop - scaledTop;

    // Normalize offsets as fractions of window (matches PolaroidControls).
    autoOffsetY = autoOffsetY / window.h;
  }

  if (edges.includes("left") || edges.includes("right") || breakout === "top-sides") {
    // Nudge so wide subjects can spill sides slightly.
    const subCx = sub.x + sub.w / 2;
    const winCx = window.x + window.w / 2;
    autoOffsetX = ((winCx - subCx) / window.w) * 0.15;
  }

  if (edges.includes("bottom") && !edges.includes("top")) {
    const wantBottom = window.y + window.h + targetBreakFraction * sub.h;
    const cy = window.y + window.h / 2;
    autoScale = Math.min(1.35, Math.max(1.05, autoScale));
    const scaledBottom = cy + (sub.y + sub.h - cy) * autoScale;
    autoOffsetY = (wantBottom - scaledBottom) / window.h;
  }

  // Combine auto layout with user multipliers/offsets (user offsets are additive).
  const subjectScale = Math.min(
    1.55,
    Math.max(0.75, autoScale * userScale)
  );
  const subjectOffsetX = Math.max(
    -0.35,
    Math.min(0.35, autoOffsetX + userOffsetX)
  );
  const subjectOffsetY = Math.max(
    -0.45,
    Math.min(0.45, autoOffsetY + userOffsetY)
  );

  return {
    subjectScale,
    subjectOffsetX,
    subjectOffsetY,
    breakout,
    estimatedTopBreakout: targetBreakFraction,
  };
}

/** Map held card so the window sits on torso, protecting the face. */
export function heldCardPlacement(options: {
  canvasW: number;
  canvasH: number;
  frameScale: number;
  bounds: SubjectBounds;
}): { card: Rect; window: Rect; cornerRadius: number } {
  const { canvasW, canvasH, frameScale, bounds } = options;
  const shortSide = Math.min(canvasW, canvasH);
  let cardW = shortSide * 0.55 * frameScale;
  let cardH = cardW / 0.8;
  const maxH = canvasH * 0.55;
  if (cardH > maxH) {
    cardH = maxH;
    cardW = cardH * 0.8;
  }

  // Place window center around mid-torso: below face band.
  // Face band heuristic: upper ~35% of subject bbox.
  const faceBandEnd = bounds.y + bounds.h * 0.38;
  // Target window top just below face band in image → map to canvas via cover later;
  // for border-only held we place card in lower-middle of canvas.
  const targetWindowCenterY = Math.min(
    canvasH * 0.62,
    Math.max(canvasH * 0.48, canvasH * (faceBandEnd + 0.22))
  );

  const inset = {
    top: cardH * 0.05,
    right: cardW * 0.055,
    bottom: cardH * 0.17,
    left: cardW * 0.055,
  };
  const windowH = cardH - inset.top - inset.bottom;
  const cardY = targetWindowCenterY - inset.top - windowH / 2;
  const cardX = (canvasW - cardW) / 2;

  return {
    card: { x: cardX, y: cardY, w: cardW, h: cardH },
    window: {
      x: cardX + inset.left,
      y: cardY + inset.top,
      w: cardW - inset.left - inset.right,
      h: windowH,
    },
    cornerRadius: cardW * 0.012,
  };
}
