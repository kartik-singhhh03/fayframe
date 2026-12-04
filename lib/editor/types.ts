import type { BreakoutMode } from "./scene-graph/types";
import type { PolaroidVariant } from "./scenes/polaroid";

export type StudioMode = "text-behind" | "pop-out" | "poster";

/** Top-level pop-out families. Polaroid uses a variant for A/B/C scenes. */
export type PopOutPreset = "polaroid" | "phone" | "paper" | "magazine";

export type PosterCategory =
  | "sports"
  | "birthday"
  | "fashion"
  | "social"
  | "youtube"
  | "event"
  | "music";

export type TextDepth = "behind" | "front";
export type TextAlign = "left" | "center" | "right";
export type ImageFilterId = "none" | "grayscale" | "sepia" | "warm" | "cool";

export interface TextSet {
  id: number;
  text: string;
  fontFamily: string;
  top: number;
  left: number;
  color: string;
  fontSize: number;
  fontWeight: number;
  opacity: number;
  shadowColor: string;
  shadowSize: number;
  rotation: number;
  tiltX: number;
  tiltY: number;
  letterSpacing: number;
  /** Line height multiplier for multi-line text. */
  lineHeight: number;
  textAlign: TextAlign;
  strokeColor: string;
  strokeWidth: number;
  /** Behind subject (default) or in front. */
  depth: TextDepth;
  visible: boolean;
  locked: boolean;
  /** Stack order within the same depth (higher draws later). */
  zIndex: number;
  /** Optional two-stop vertical gradient fill. */
  gradientEnabled: boolean;
  gradientColor2: string;
  glowSize: number;
  glowColor: string;
  /** Fake 3D extrusion depth in px (drawn behind fill). */
  extrusionDepth: number;
  extrusionColor: string;
  /** Solid plate behind glyphs. */
  backgroundColor: string;
  backgroundPadding: number;
}

export interface PopOutControls {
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
  /** Apply mask-based auto breakout (user offsets stack on top). */
  autoBreakout?: boolean;
}

/** Shared transform for original + cutout (must stay locked together). */
export interface ImageViewport {
  /** 1 = fit, up to ~3 */
  zoom: number;
  /** Pan as % of stage (-50..50) */
  offsetX: number;
  offsetY: number;
  /** Edge crop as fraction of image (0..0.35) */
  cropTop: number;
  cropRight: number;
  cropBottom: number;
  cropLeft: number;
  /** Degrees */
  rotation: number;
  flipH: boolean;
  flipV: boolean;
  /** 100 = neutral */
  brightness: number;
  contrast: number;
  saturation: number;
  filter: ImageFilterId;
}

export const DEFAULT_IMAGE_VIEWPORT: ImageViewport = {
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  cropTop: 0,
  cropRight: 0,
  cropBottom: 0,
  cropLeft: 0,
  rotation: 0,
  flipH: false,
  flipV: false,
  brightness: 100,
  contrast: 100,
  saturation: 100,
  filter: "none",
};

export interface SceneState {
  selectedImage: string | null;
  removedBgImageUrl: string | null;
  /** Working cutout after optional manual mask refine (falls back to removedBg). */
  refinedCutoutUrl: string | null;
  isImageSetupDone: boolean;
  textSets: TextSet[];
  mode: StudioMode;
  popOutPreset: PopOutPreset;
  /** Polaroid A/B/C art direction. */
  polaroidVariant: PolaroidVariant;
  popOutControls: PopOutControls;
  posterTemplateId: string | null;
  activePresetId: string | null;
  imageViewport: ImageViewport;
  /** Hide typography + cutout to show original photo only. */
  showBefore: boolean;
  exportSizeId: string;
  exportFormat: string;
}

export function createDefaultTextSet(id = 1): TextSet {
  return {
    id,
    text: "STAND OUT",
    fontFamily: "Oswald",
    top: 0,
    left: 0,
    color: "white",
    fontSize: 200,
    fontWeight: 700,
    opacity: 1,
    shadowColor: "rgba(0, 0, 0, 0.75)",
    shadowSize: 10,
    rotation: 0,
    tiltX: 0,
    tiltY: 0,
    letterSpacing: 4,
    lineHeight: 1.05,
    textAlign: "center",
    strokeColor: "transparent",
    strokeWidth: 0,
    depth: "behind",
    visible: true,
    locked: false,
    zIndex: id,
    gradientEnabled: false,
    gradientColor2: "#ff4d2e",
    glowSize: 0,
    glowColor: "rgba(255,255,255,0.8)",
    extrusionDepth: 0,
    extrusionColor: "rgba(0,0,0,0.45)",
    backgroundColor: "transparent",
    backgroundPadding: 8,
  };
}

export const DEFAULT_POP_OUT_CONTROLS: PopOutControls = {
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
