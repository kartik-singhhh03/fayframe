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

export interface SceneState {
  selectedImage: string | null;
  removedBgImageUrl: string | null;
  isImageSetupDone: boolean;
  textSets: TextSet[];
  mode: StudioMode;
  popOutPreset: PopOutPreset;
  /** Polaroid A/B/C art direction. */
  polaroidVariant: PolaroidVariant;
  popOutControls: PopOutControls;
  posterTemplateId: string | null;
  activePresetId: string | null;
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
