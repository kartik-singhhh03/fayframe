import type { PopOutPreset } from "./types";
import type { Rect } from "./geometry";

export interface PopOutTemplateConfig {
  id: PopOutPreset;
  name: string;
  description: string;
  /** Outer card size as fraction of the shorter canvas side. */
  cardShortSideRatio: number;
  /** Card aspect ratio = width / height. */
  cardAspect: number;
  /** Inset for photo window as fractions of card size. */
  windowInset: { top: number; right: number; bottom: number; left: number };
  cornerRadius: number;
  rotationDeg: number;
  /** Vertical placement of card center (0–1 of canvas height). */
  cardCenterY: number;
  /** Nudge fitted photo upward inside window (fraction of window height). */
  subjectLift: number;
  frameColor: string;
  stageBackground: string;
  shadow: {
    blur: number;
    offsetX: number;
    offsetY: number;
    color: string;
  };
  contactShadow: {
    widthRatio: number;
    heightRatio: number;
    offsetY: number;
    color: string;
  };
}

export const POP_OUT_TEMPLATES: Record<PopOutPreset, PopOutTemplateConfig> = {
  polaroid: {
    id: "polaroid",
    name: "Polaroid Pop",
    description: "Instant frame with a natural subject breakover the top edge",
    cardShortSideRatio: 0.62,
    cardAspect: 0.82,
    windowInset: { top: 0.055, right: 0.055, bottom: 0.18, left: 0.055 },
    cornerRadius: 0.012,
    rotationDeg: -4.5,
    cardCenterY: 0.58,
    subjectLift: 0.08,
    frameColor: "#f7f4ef",
    stageBackground: "#1a1816",
    shadow: {
      blur: 48,
      offsetX: 18,
      offsetY: 28,
      color: "rgba(0,0,0,0.45)",
    },
    contactShadow: {
      widthRatio: 0.72,
      heightRatio: 0.045,
      offsetY: 0.02,
      color: "rgba(0,0,0,0.35)",
    },
  },
  phone: {
    id: "phone",
    name: "Phone Escape",
    description: "Subject climbing out of a device bezel",
    cardShortSideRatio: 0.48,
    cardAspect: 0.52,
    windowInset: { top: 0.04, right: 0.045, bottom: 0.06, left: 0.045 },
    cornerRadius: 0.08,
    rotationDeg: -2,
    cardCenterY: 0.55,
    subjectLift: 0.1,
    frameColor: "#111111",
    stageBackground: "#0c0c0c",
    shadow: {
      blur: 40,
      offsetX: 14,
      offsetY: 24,
      color: "rgba(0,0,0,0.5)",
    },
    contactShadow: {
      widthRatio: 0.55,
      heightRatio: 0.04,
      offsetY: 0.015,
      color: "rgba(0,0,0,0.4)",
    },
  },
  paper: {
    id: "paper",
    name: "Paper Break",
    description: "Torn-paper portal with layered edges",
    cardShortSideRatio: 0.66,
    cardAspect: 0.9,
    windowInset: { top: 0.04, right: 0.04, bottom: 0.04, left: 0.04 },
    cornerRadius: 0.004,
    rotationDeg: 3,
    cardCenterY: 0.56,
    subjectLift: 0.06,
    frameColor: "#efe7d8",
    stageBackground: "#14120f",
    shadow: {
      blur: 36,
      offsetX: 12,
      offsetY: 20,
      color: "rgba(0,0,0,0.4)",
    },
    contactShadow: {
      widthRatio: 0.7,
      heightRatio: 0.04,
      offsetY: 0.018,
      color: "rgba(0,0,0,0.32)",
    },
  },
  magazine: {
    id: "magazine",
    name: "Magazine Pop",
    description: "Editorial cover crop with bold type band",
    cardShortSideRatio: 0.58,
    cardAspect: 0.72,
    windowInset: { top: 0.02, right: 0.02, bottom: 0.14, left: 0.02 },
    cornerRadius: 0.006,
    rotationDeg: -1.5,
    cardCenterY: 0.54,
    subjectLift: 0.07,
    frameColor: "#fafafa",
    stageBackground: "#101010",
    shadow: {
      blur: 42,
      offsetX: 16,
      offsetY: 22,
      color: "rgba(0,0,0,0.48)",
    },
    contactShadow: {
      widthRatio: 0.68,
      heightRatio: 0.042,
      offsetY: 0.016,
      color: "rgba(0,0,0,0.36)",
    },
  },
};

export interface ResolvedPopOutLayout {
  canvas: { w: number; h: number };
  card: Rect;
  window: Rect;
  rotationDeg: number;
  cornerRadiusPx: number;
  subjectLiftPx: number;
  config: PopOutTemplateConfig;
}

export function resolvePopOutLayout(
  canvasW: number,
  canvasH: number,
  preset: PopOutPreset
): ResolvedPopOutLayout {
  const config = POP_OUT_TEMPLATES[preset];
  const shortSide = Math.min(canvasW, canvasH);
  let cardW = shortSide * config.cardShortSideRatio;
  let cardH = cardW / config.cardAspect;

  // Keep card on canvas with padding for pop-out headroom.
  const maxH = canvasH * 0.72;
  if (cardH > maxH) {
    cardH = maxH;
    cardW = cardH * config.cardAspect;
  }

  const cardX = (canvasW - cardW) / 2;
  const cardY = canvasH * config.cardCenterY - cardH / 2;

  const inset = {
    top: cardH * config.windowInset.top,
    right: cardW * config.windowInset.right,
    bottom: cardH * config.windowInset.bottom,
    left: cardW * config.windowInset.left,
  };

  const windowRect: Rect = {
    x: cardX + inset.left,
    y: cardY + inset.top,
    w: cardW - inset.left - inset.right,
    h: cardH - inset.top - inset.bottom,
  };

  return {
    canvas: { w: canvasW, h: canvasH },
    card: { x: cardX, y: cardY, w: cardW, h: cardH },
    window: windowRect,
    rotationDeg: config.rotationDeg,
    cornerRadiusPx: cardW * config.cornerRadius,
    subjectLiftPx: windowRect.h * config.subjectLift,
    config,
  };
}
