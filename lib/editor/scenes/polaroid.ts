import type { Rect } from "../geometry";
import type {
  BreakoutMode,
  SceneGraph,
  SceneLayer,
} from "../scene-graph/types";
import { breakoutEdgesFromMode } from "../scene-graph/geometry";
import { hashSeed } from "../scene-graph/seeded-random";
import { getPolaroidBackground } from "./polaroid-backgrounds";
import {
  analyzeSubjectBounds,
  computeBreakoutLayout,
  evaluateHeldSuitability,
  heldCardPlacement,
  type HeldSuitability,
  type SubjectBounds,
} from "./subject-analysis";

export type PolaroidVariant = "floating" | "portrait" | "held";

export interface PolaroidControls {
  subjectScale: number;
  subjectOffsetX: number;
  subjectOffsetY: number;
  frameScale: number;
  frameAngle: number;
  breakout: BreakoutMode;
  shadowIntensity: number;
  backgroundId: string;
  cropZoom: number;
  caption: string;
  /**
   * When true (default), auto layout from the cutout mask is applied, then
   * user scale/offset act as multipliers/additions on top.
   */
  autoBreakout?: boolean;
}

export const DEFAULT_POLAROID_CONTROLS: PolaroidControls = {
  subjectScale: 1,
  subjectOffsetX: 0,
  subjectOffsetY: 0,
  frameScale: 1,
  frameAngle: -8,
  breakout: "top-sides",
  shadowIntensity: 0.9,
  backgroundId: "studio-blush",
  cropZoom: 1,
  caption: "",
  autoBreakout: true,
};

export interface PolaroidSceneMeta {
  id: PolaroidVariant;
  name: string;
  description: string;
  defaults: Partial<PolaroidControls>;
  photoTips: string[];
  assetNotes: string[];
}

export const POLAROID_VARIANTS: PolaroidSceneMeta[] = [
  {
    id: "floating",
    name: "Floating Polaroid",
    description:
      "Premium studio Polaroid — subject emerges over the top and sides by default.",
    defaults: {
      backgroundId: "studio-blush",
      frameAngle: -8,
      breakout: "top-sides",
      subjectScale: 1,
      subjectOffsetY: 0,
      frameScale: 0.9,
      shadowIntensity: 0.92,
      autoBreakout: true,
    },
    photoTips: [
      "Clear head-and-shoulders or three-quarter portraits work best.",
      "Auto breakout lifts the subject so hair/shoulders cross the frame.",
    ],
    assetNotes: [
      "Frame is Canvas-generated paper stock with thickness lip.",
      "Studio grain is deterministic (seeded) for preview/export parity.",
    ],
  },
  {
    id: "portrait",
    name: "Pop-Out Portrait",
    description:
      "Oversized editorial Polaroid with stronger tilt, noir stage, and bold breakout.",
    defaults: {
      backgroundId: "studio-noir",
      frameAngle: -14,
      breakout: "top-sides",
      subjectScale: 1.05,
      subjectOffsetY: 0,
      frameScale: 1.08,
      shadowIntensity: 0.95,
      autoBreakout: true,
    },
    photoTips: [
      "Arms near the edge sell side breakout.",
      "Dark studio stage is intentional — different from Floating’s blush set.",
    ],
    assetNotes: ["Larger card, cooler grade, heavier contact shadow."],
  },
  {
    id: "held",
    name: "Held Polaroid Scene",
    description:
      "Photo-world portal with bottom breakout — only for waist-up / full-body crops.",
    defaults: {
      backgroundId: "studio-ink",
      frameAngle: 0,
      breakout: "bottom-sides",
      subjectScale: 1,
      subjectOffsetY: 0,
      frameScale: 0.7,
      shadowIntensity: 0.75,
      cropZoom: 1.02,
      autoBreakout: true,
    },
    photoTips: [
      "Requires waist-up or full-body. Close headshots are blocked automatically.",
      "No hand overlay until a licensed asset is added.",
    ],
    assetNotes: [
      "OPTIONAL: public/assets/frames/held-hand-overlay.png (licensed).",
    ],
  },
];

function studioCardLayout(
  canvasW: number,
  canvasH: number,
  variant: "floating" | "portrait",
  frameScale: number
): { card: Rect; window: Rect; cornerRadius: number } {
  const shortSide = Math.min(canvasW, canvasH);
  const base = variant === "portrait" ? 0.72 : 0.6;
  let cardW = shortSide * base * frameScale;
  // Instant-film aspect with thick bottom margin.
  let cardH = cardW / (variant === "portrait" ? 0.78 : 0.8);
  const maxH = canvasH * (variant === "portrait" ? 0.82 : 0.76);
  if (cardH > maxH) {
    cardH = maxH;
    cardW = cardH * (variant === "portrait" ? 0.78 : 0.8);
  }

  const cardX = (canvasW - cardW) / 2;
  // Leave headroom above the card for breakout.
  const cardY =
    variant === "portrait"
      ? canvasH * 0.56 - cardH / 2
      : canvasH * 0.55 - cardH / 2;

  const inset = {
    top: cardH * (variant === "portrait" ? 0.048 : 0.052),
    right: cardW * 0.058,
    bottom: cardH * (variant === "portrait" ? 0.19 : 0.175),
    left: cardW * 0.058,
  };

  return {
    card: { x: cardX, y: cardY, w: cardW, h: cardH },
    window: {
      x: cardX + inset.left,
      y: cardY + inset.top,
      w: cardW - inset.left - inset.right,
      h: cardH - inset.top - inset.bottom,
    },
    // Slightly larger radius reads more like physical paper stock.
    cornerRadius: cardW * 0.018,
  };
}

function buildUnsuitableHeldScene(
  width: number,
  height: number,
  suitability: HeldSuitability
): SceneGraph {
  const layers: SceneLayer[] = [
    {
      id: "held-block-bg",
      kind: "canvasBackground",
      zIndex: 0,
      visible: true,
      opacity: 1,
      fill: { type: "solid", color: "#161412" },
      grain: 0.2,
      grainSeed: hashSeed("held-blocked"),
    },
    {
      id: "held-block-photo",
      kind: "sceneBackground",
      zIndex: 10,
      visible: true,
      opacity: 0.35,
      asset: "original",
      dest: { x: 0, y: 0, w: width, h: height },
      fit: "cover",
    },
    {
      id: "held-block-title",
      kind: "typographyFront",
      zIndex: 40,
      visible: true,
      opacity: 1,
      text: "Held Polaroid unavailable for this photo",
      x: width / 2,
      y: height * 0.42,
      fontFamily: "Georgia, serif",
      fontSize: Math.max(22, width * 0.028),
      fontWeight: 600,
      color: "#f5efe6",
      align: "center",
      maxWidth: width * 0.8,
    },
    {
      id: "held-block-body",
      kind: "typographyFront",
      zIndex: 41,
      visible: true,
      opacity: 0.9,
      text: suitability.reason,
      x: width / 2,
      y: height * 0.52,
      fontFamily: "system-ui, sans-serif",
      fontSize: Math.max(16, width * 0.018),
      fontWeight: 400,
      color: "#d4ccc0",
      align: "center",
      maxWidth: width * 0.75,
    },
    {
      id: "held-block-cta",
      kind: "typographyFront",
      zIndex: 42,
      visible: true,
      opacity: 0.85,
      text: `Try ${suitability.suggestVariant === "portrait" ? "Pop-Out Portrait" : "Floating Polaroid"} instead.`,
      x: width / 2,
      y: height * 0.62,
      fontFamily: "system-ui, sans-serif",
      fontSize: Math.max(15, width * 0.016),
      fontWeight: 500,
      color: "#f0a070",
      align: "center",
      maxWidth: width * 0.7,
    },
  ];

  return {
    id: "polaroid-held-blocked",
    name: "Held / blocked",
    width,
    height,
    grainSeed: hashSeed("held-blocked"),
    layers,
  };
}

export interface BuildPolaroidOptions {
  width: number;
  height: number;
  variant: PolaroidVariant;
  controls: PolaroidControls;
  /** Pre-analyzed bounds; if omitted and cutout provided via compose, pass bounds in. */
  subjectBounds?: SubjectBounds | null;
  imageWidth?: number;
  imageHeight?: number;
}

/**
 * Build a full scene graph for a Polaroid variation.
 */
export function buildPolaroidScene(options: BuildPolaroidOptions): SceneGraph {
  const { width, height, variant, controls } = options;
  const grainSeed = hashSeed(`polaroid:${variant}:${controls.backgroundId}`);
  const bounds = options.subjectBounds ?? null;

  if (variant === "held") {
    const suitability = evaluateHeldSuitability(bounds);
    if (!suitability.suitable) {
      return buildUnsuitableHeldScene(width, height, suitability);
    }
  }

  const bg = getPolaroidBackground(controls.backgroundId);
  const shadowMul = controls.shadowIntensity;
  const s = Math.min(width, height) / 1000;
  const zoom = Math.max(0.85, Math.min(1.4, controls.cropZoom));

  let card: Rect;
  let window: Rect;
  let cornerRadius: number;

  if (variant === "held" && bounds) {
    ({ card, window, cornerRadius } = heldCardPlacement({
      canvasW: width,
      canvasH: height,
      frameScale: controls.frameScale,
      bounds,
    }));
  } else {
    ({ card, window, cornerRadius } = studioCardLayout(
      width,
      height,
      variant === "portrait" ? "portrait" : "floating",
      controls.frameScale
    ));
  }

  const imgW = options.imageWidth || width;
  const imgH = options.imageHeight || height;

  let subjectScale = controls.subjectScale;
  let subjectOffsetX = controls.subjectOffsetX;
  let subjectOffsetY = controls.subjectOffsetY;
  let breakoutMode = controls.breakout;

  if (controls.autoBreakout !== false && bounds && variant !== "held") {
    const layout = computeBreakoutLayout({
      imageW: imgW,
      imageH: imgH,
      window,
      bounds,
      preferredBreakout: controls.breakout,
      userScale: controls.subjectScale,
      userOffsetX: controls.subjectOffsetX,
      userOffsetY: controls.subjectOffsetY,
      baseScale: variant === "portrait" ? 1.18 : 1.14,
    });
    subjectScale = layout.subjectScale;
    subjectOffsetX = layout.subjectOffsetX;
    subjectOffsetY = layout.subjectOffsetY;
    breakoutMode = layout.breakout;
  } else if (variant === "held" && bounds && controls.autoBreakout !== false) {
    const layout = computeBreakoutLayout({
      imageW: imgW,
      imageH: imgH,
      window,
      bounds,
      preferredBreakout: "bottom-sides",
      userScale: controls.subjectScale,
      userOffsetX: controls.subjectOffsetX,
      userOffsetY: controls.subjectOffsetY,
      baseScale: 1.06,
    });
    // For held cover-fit world, keep scale near 1; use Y nudge for bottom spill.
    subjectScale = Math.min(1.15, layout.subjectScale);
    subjectOffsetX = layout.subjectOffsetX * 0.5;
    subjectOffsetY = Math.max(0.02, layout.subjectOffsetY);
    breakoutMode = "bottom-sides";
  }

  const edges = breakoutEdgesFromMode(breakoutMode);
  const ox = subjectOffsetX * window.w;
  const oy = subjectOffsetY * window.h;
  const fitBox: Rect = { x: window.x, y: window.y, w: window.w, h: window.h };

  const layers: SceneLayer[] = [];
  const paperFill = variant === "portrait" ? "#f3eee6" : "#f7f2ea";
  const lipFill = variant === "portrait" ? "#ddd5c8" : "#ebe4d8";

  if (variant === "held") {
    layers.push({
      id: "held-photo-world",
      kind: "sceneBackground",
      zIndex: 10,
      visible: true,
      opacity: 1,
      asset: "original",
      dest: { x: 0, y: 0, w: width, h: height },
      fit: "cover",
      scale: zoom,
    });
    layers.push({
      id: "held-vignette",
      kind: "lighting",
      zIndex: 15,
      visible: true,
      opacity: 0.5,
      fill: {
        type: "radial",
        cx: width / 2,
        cy: height * 0.45,
        r: Math.max(width, height) * 0.8,
        stops: [
          { offset: 0, color: "rgba(0,0,0,0)" },
          { offset: 1, color: "rgba(0,0,0,0.5)" },
        ],
      },
    });
  } else {
    layers.push({
      id: "studio-bg",
      kind: "canvasBackground",
      zIndex: 0,
      visible: true,
      opacity: 1,
      fill: {
        type: "linear",
        x0: 0,
        y0: 0,
        x1: width * 0.2,
        y1: height,
        stops: [
          { offset: 0, color: bg.colors[0] },
          { offset: 1, color: bg.colors[1] || bg.colors[0] },
        ],
      },
      grain: bg.grain,
      grainSeed,
    });
    // Depth wash (spotlight)
    layers.push({
      id: "studio-wash",
      kind: "lighting",
      zIndex: 4,
      visible: true,
      opacity: 0.55,
      fill: {
        type: "radial",
        cx: width * 0.5,
        cy: height * 0.38,
        r: Math.max(width, height) * 0.55,
        stops: [
          { offset: 0, color: bg.wash || "rgba(255,255,255,0.25)" },
          { offset: 1, color: "rgba(0,0,0,0)" },
        ],
      },
    });
    layers.push({
      id: "floor-wash",
      kind: "lighting",
      zIndex: 5,
      visible: true,
      opacity: 0.45,
      fill: {
        type: "radial",
        cx: width / 2,
        cy: height * 0.95,
        r: width * 0.6,
        stops: [
          { offset: 0, color: "rgba(0,0,0,0.28)" },
          { offset: 1, color: "rgba(0,0,0,0)" },
        ],
      },
    });
  }

  // Ambient contact under card
  layers.push({
    id: "frame-contact-shadow",
    kind: "subjectShadow",
    zIndex: 20,
    visible: true,
    opacity: 0.65 * shadowMul,
    cx: card.x + card.w / 2 + 10 * s,
    cy: card.y + card.h + card.h * 0.035,
    radiusX: card.w * 0.48,
    radiusY: card.h * 0.04,
    color: `rgba(0,0,0,${0.45 * shadowMul})`,
  });

  if (variant !== "held") {
    layers.push({
      id: "subject-wall-shadow",
      kind: "subjectShadow",
      zIndex: 22,
      visible: true,
      opacity: 0.45 * shadowMul,
      cx: card.x + card.w * 0.4 - 28 * s,
      cy: card.y + card.h * 0.52,
      radiusX: card.w * 0.42,
      radiusY: card.h * 0.52,
      color: `rgba(0,0,0,${(variant === "portrait" ? 0.4 : 0.3) * shadowMul})`,
    });

    // Paper body + outer drop shadow (thickness feel)
    layers.push({
      id: "frame-back",
      kind: "frameBack",
      zIndex: 30,
      visible: true,
      opacity: 1,
      rect: card,
      cornerRadius,
      fill: paperFill,
      paperFinish: true,
      shadow: {
        color: `rgba(0,0,0,${0.5 * shadowMul})`,
        blur: (variant === "portrait" ? 56 : 48) * s,
        offsetX: 14 * s,
        offsetY: 30 * s,
      },
    });

    // Inner thickness lip
    layers.push({
      id: "window-lip",
      kind: "frameFront",
      zIndex: 35,
      visible: true,
      opacity: 1,
      rect: {
        x: window.x - 2 * s,
        y: window.y - 2 * s,
        w: window.w + 4 * s,
        h: window.h + 4 * s,
      },
      cornerRadius: 2,
      fill: lipFill,
    });

    layers.push({
      id: "photo-in-window",
      kind: "originalPhoto",
      zIndex: 40,
      visible: true,
      opacity: 1,
      asset: "original",
      dest: fitBox,
      fit: "contain",
      clip: window,
      scale: subjectScale,
      offsetX: ox,
      offsetY: oy,
    });

    // Soft AO inside window top (print depth)
    layers.push({
      id: "window-inner-ao",
      kind: "lighting",
      zIndex: 45,
      visible: true,
      opacity: 0.5,
      clip: window,
      fill: {
        type: "linear",
        x0: window.x,
        y0: window.y,
        x1: window.x,
        y1: window.y + window.h * 0.25,
        stops: [
          { offset: 0, color: "rgba(0,0,0,0.18)" },
          { offset: 1, color: "rgba(0,0,0,0)" },
        ],
      },
    });

    layers.push({
      id: "frame-border-reinforce",
      kind: "frameFront",
      zIndex: 50,
      visible: true,
      opacity: 1,
      rect: card,
      cornerRadius,
      fill: paperFill,
      borderOnly: true,
      windowInset: {
        top: window.y - card.y,
        right: card.x + card.w - (window.x + window.w),
        bottom: card.y + card.h - (window.y + window.h),
        left: window.x - card.x,
      },
      paperFinish: true,
    });

    // Contact shadow band along breakout edge (under subject, above border)
    if (edges.includes("top")) {
      const band: Rect = {
        x: window.x,
        y: card.y - 6 * s,
        w: window.w,
        h: window.y - card.y + 14 * s,
      };
      layers.push({
        id: "window-breakout-contact-shadow",
        kind: "lighting",
        zIndex: 55,
        visible: true,
        opacity: 0.55 * shadowMul,
        clip: band,
        fill: {
          type: "linear",
          x0: band.x,
          y0: band.y,
          x1: band.x,
          y1: band.y + band.h,
          stops: [
            { offset: 0, color: "rgba(0,0,0,0)" },
            { offset: 0.55, color: `rgba(0,0,0,${0.28 * shadowMul})` },
            { offset: 1, color: "rgba(0,0,0,0)" },
          ],
        },
      });
    }

    layers.push({
      id: "foreground-subject",
      kind: "foregroundSubject",
      zIndex: 60,
      visible: true,
      opacity: 1,
      asset: "cutout",
      dest: fitBox,
      fit: "contain",
      scale: subjectScale,
      offsetX: ox,
      offsetY: oy,
      breakout: { card, window, edges },
      shadow: {
        color: `rgba(0,0,0,${0.4 * shadowMul})`,
        blur: 22 * s,
        offsetX: 3 * s,
        offsetY: 12 * s,
      },
    });
  } else {
    const worldBox: Rect = { x: 0, y: 0, w: width, h: height };
    layers.push({
      id: "frame-back",
      kind: "frameBack",
      zIndex: 30,
      visible: true,
      opacity: 1,
      rect: card,
      cornerRadius,
      fill: "#f7f4ef",
      borderOnly: true,
      windowInset: {
        top: window.y - card.y,
        right: card.x + card.w - (window.x + window.w),
        bottom: card.y + card.h - (window.y + window.h),
        left: window.x - card.x,
      },
      paperFinish: true,
      shadow: {
        color: `rgba(0,0,0,${0.4 * shadowMul})`,
        blur: 40 * s,
        offsetX: 8 * s,
        offsetY: 16 * s,
      },
    });

    layers.push({
      id: "foreground-subject",
      kind: "foregroundSubject",
      zIndex: 60,
      visible: true,
      opacity: 1,
      asset: "cutout",
      dest: worldBox,
      fit: "cover",
      scale: subjectScale * zoom,
      offsetX: ox,
      offsetY: oy,
      breakout: { card, window, edges },
      shadow: {
        color: `rgba(0,0,0,${0.32 * shadowMul})`,
        blur: 16 * s,
        offsetX: 2 * s,
        offsetY: 8 * s,
      },
    });
  }

  // Caption only in reserved footer band (never over photo window / subject body)
  if (controls.caption && controls.caption.trim() && variant !== "held") {
    const footerTop = window.y + window.h;
    const footerBottom = card.y + card.h;
    const footerMid = footerTop + (footerBottom - footerTop) * 0.55;
    layers.push({
      id: "polaroid-caption",
      kind: "typographyFront",
      zIndex: 70,
      visible: true,
      opacity: 0.88,
      editable: true,
      text: controls.caption.trim(),
      x: card.x + card.w / 2,
      y: footerMid,
      fontFamily: "Georgia, 'Times New Roman', serif",
      fontSize: Math.max(14, card.w * 0.042),
      fontWeight: 400,
      color: variant === "portrait" ? "#2a2620" : "#3a342c",
      align: "center",
      letterSpacing: 1.2,
      maxWidth: window.w,
    });
  } else if (
    controls.caption &&
    controls.caption.trim() &&
    variant === "held"
  ) {
    // Held: caption only on the bottom paper margin, not over the photo world.
    const footerTop = window.y + window.h;
    const footerBottom = card.y + card.h;
    if (footerBottom - footerTop > card.h * 0.1) {
      layers.push({
        id: "polaroid-caption",
        kind: "typographyFront",
        zIndex: 70,
        visible: true,
        opacity: 0.9,
        editable: true,
        text: controls.caption.trim(),
        x: card.x + card.w / 2,
        y: footerTop + (footerBottom - footerTop) * 0.55,
        fontFamily: "Georgia, 'Times New Roman', serif",
        fontSize: Math.max(12, card.w * 0.04),
        fontWeight: 400,
        color: "#3a342c",
        align: "center",
        maxWidth: window.w * 0.95,
      });
    }
  }

  layers.push({
    id: "finish-grade",
    kind: "lighting",
    zIndex: 90,
    visible: true,
    opacity: variant === "portrait" ? 0.28 : 0.18,
    blendMode: "soft-light",
    fill: {
      type: "radial",
      cx: width / 2,
      cy: height * 0.36,
      r: Math.max(width, height) * 0.72,
      stops:
        variant === "portrait"
          ? [
              { offset: 0, color: "rgba(255,220,180,0.25)" },
              { offset: 1, color: "rgba(10,8,6,0.55)" },
            ]
          : [
              { offset: 0, color: "rgba(255,245,230,0.3)" },
              { offset: 1, color: "rgba(30,20,18,0.3)" },
            ],
    },
  });

  const angle = controls.frameAngle;

  return {
    id: `polaroid-${variant}`,
    name: `Polaroid / ${variant}`,
    width,
    height,
    grainSeed,
    frameGroup:
      variant === "held" || angle === 0
        ? undefined
        : {
            cx: card.x + card.w / 2,
            cy: card.y + card.h / 2,
            width: card.w,
            height: card.h,
            rotationDeg: angle,
            opacity: 1,
          },
    layers,
  };
}

export function mergePolaroidControls(
  variant: PolaroidVariant,
  overrides?: Partial<PolaroidControls>
): PolaroidControls {
  const meta = POLAROID_VARIANTS.find((v) => v.id === variant)!;
  return {
    ...DEFAULT_POLAROID_CONTROLS,
    ...meta.defaults,
    ...overrides,
  };
}

export {
  analyzeSubjectBounds,
  evaluateHeldSuitability,
};
export type { HeldSuitability, SubjectBounds };
