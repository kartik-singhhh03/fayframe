import type { Rect } from "../geometry";

/** Shared layer kinds for every Fayframe template. */
export type LayerKind =
  | "canvasBackground"
  | "sceneBackground"
  | "originalPhoto"
  | "photoWindow"
  | "frameBack"
  | "frameFront"
  | "tornPaper"
  | "foregroundSubject"
  | "subjectShadow"
  | "typographyBehind"
  | "typographyFront"
  | "decorativeGraphics"
  | "texture"
  | "lighting"
  | "overlays";

export type BlendMode = GlobalCompositeOperation;

export type BreakoutEdge = "top" | "bottom" | "left" | "right";

export type BreakoutMode =
  | "top"
  | "bottom"
  | "left"
  | "right"
  | "top-sides"
  | "bottom-sides"
  | "all-sides";

export interface Transform2D {
  /** Center X in canvas pixels. */
  cx: number;
  /** Center Y in canvas pixels. */
  cy: number;
  width: number;
  height: number;
  rotationDeg: number;
  opacity: number;
}

export interface ShadowSpec {
  color: string;
  blur: number;
  offsetX: number;
  offsetY: number;
}

export interface LayerBase {
  id: string;
  kind: LayerKind;
  zIndex: number;
  visible: boolean;
  opacity: number;
  blendMode?: BlendMode;
  editable?: boolean;
}

export interface FillLayer extends LayerBase {
  kind: "canvasBackground" | "lighting" | "texture";
  fill:
    | { type: "solid"; color: string }
    | {
        type: "linear";
        x0: number;
        y0: number;
        x1: number;
        y1: number;
        stops: { offset: number; color: string }[];
      }
    | { type: "radial"; cx: number; cy: number; r: number; stops: { offset: number; color: string }[] };
  /** Optional full-canvas noise strength 0–1. */
  grain?: number;
  /** Deterministic grain seed (required when grain > 0 for preview/export parity). */
  grainSeed?: number;
  /** Optional clip rect (e.g. window AO bands). */
  clip?: Rect;
}

export interface SceneGraphMeta {
  /** Scene-wide grain seed shared by all grain layers. */
  grainSeed?: number;
}

export interface ImageAssetLayer extends LayerBase {
  kind: "sceneBackground" | "originalPhoto" | "foregroundSubject" | "overlays";
  asset: "original" | "cutout" | "custom";
  customSrc?: string;
  /** Destination rect in canvas space (pre-rotation parent). */
  dest: Rect;
  fit: "contain" | "cover" | "fill";
  clip?: Rect;
  /** When set, subject may paint over selected frame borders. */
  breakout?: {
    card: Rect;
    window: Rect;
    edges: BreakoutEdge[];
  };
  shadow?: ShadowSpec;
  /** Extra scale around dest center. */
  scale?: number;
  offsetX?: number;
  offsetY?: number;
}

export interface FrameLayer extends LayerBase {
  kind: "frameBack" | "frameFront" | "photoWindow";
  rect: Rect;
  cornerRadius: number;
  fill: string;
  stroke?: { color: string; width: number };
  shadow?: ShadowSpec;
  /** If true, only the border band is filled (transparent window). */
  borderOnly?: boolean;
  windowInset?: { top: number; right: number; bottom: number; left: number };
  /** Subtle paper gradient overlay. */
  paperFinish?: boolean;
}

export interface EllipseShadowLayer extends LayerBase {
  kind: "subjectShadow";
  cx: number;
  cy: number;
  radiusX: number;
  radiusY: number;
  color: string;
}

export interface TextLayer extends LayerBase {
  kind: "typographyBehind" | "typographyFront";
  text: string;
  x: number;
  y: number;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  color: string;
  align: CanvasTextAlign;
  letterSpacing?: number;
  maxWidth?: number;
}

export interface PathDecorLayer extends LayerBase {
  kind: "decorativeGraphics" | "tornPaper";
  paths: { d: string; fill: string; stroke?: string; strokeWidth?: number }[];
  shadow?: ShadowSpec;
}

export type SceneLayer =
  | FillLayer
  | ImageAssetLayer
  | FrameLayer
  | EllipseShadowLayer
  | TextLayer
  | PathDecorLayer;

export interface SceneGraph {
  id: string;
  name: string;
  width: number;
  height: number;
  /** Parent transform applied to frame group (tilt). */
  frameGroup?: Transform2D;
  /** Deterministic seed for studio grain (preview === export). */
  grainSeed?: number;
  layers: SceneLayer[];
}

export interface SceneAssets {
  original: HTMLImageElement;
  cutout: HTMLImageElement;
  custom?: Record<string, HTMLImageElement>;
}

export interface RenderOptions {
  mimeType?: "image/png" | "image/jpeg" | "image/webp";
  quality?: number;
}
