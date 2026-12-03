import type { PopOutControls, PopOutPreset } from "./types";
import { containFit, roundRectPath } from "./geometry";
import { resolvePopOutLayout } from "./popout-templates";
import { loadImage, renderSceneGraph } from "./scene-graph/render";
import {
  analyzeSubjectBounds,
  buildPolaroidScene,
  evaluateHeldSuitability,
  type PolaroidVariant,
} from "./scenes/polaroid";

export type ExportMime = "image/png" | "image/jpeg" | "image/webp";

export interface ComposePopOutResult {
  dataUrl: string;
  heldSuitability?: ReturnType<typeof evaluateHeldSuitability>;
}

/**
 * Professional pop-out composition.
 * Polaroid uses the shared scene-graph pipeline (preview === export).
 */
export async function composePopOut(options: {
  canvas: HTMLCanvasElement;
  originalSrc: string;
  cutoutSrc: string;
  preset: PopOutPreset;
  polaroidVariant?: PolaroidVariant;
  controls?: PopOutControls;
  mimeType?: ExportMime;
  quality?: number;
}): Promise<string> {
  const result = await composePopOutDetailed(options);
  return result.dataUrl;
}

export async function composePopOutDetailed(options: {
  canvas: HTMLCanvasElement;
  originalSrc: string;
  cutoutSrc: string;
  preset: PopOutPreset;
  polaroidVariant?: PolaroidVariant;
  controls?: PopOutControls;
  mimeType?: ExportMime;
  quality?: number;
}): Promise<ComposePopOutResult> {
  if (options.preset === "polaroid" && options.controls) {
    const original = await loadImage(options.originalSrc);
    const cutout = await loadImage(options.cutoutSrc);
    const width = original.naturalWidth || original.width;
    const height = original.naturalHeight || original.height;
    const subjectBounds = analyzeSubjectBounds(cutout);
    const variant = options.polaroidVariant || "floating";
    const heldSuitability =
      variant === "held" ? evaluateHeldSuitability(subjectBounds) : undefined;

    const graph = buildPolaroidScene({
      width,
      height,
      variant,
      controls: options.controls,
      subjectBounds,
      imageWidth: width,
      imageHeight: height,
    });

    const dataUrl = renderSceneGraph(
      options.canvas,
      graph,
      { original, cutout },
      {
        mimeType: options.mimeType || "image/png",
        quality: options.quality,
      }
    );
    return { dataUrl, heldSuitability };
  }

  return { dataUrl: await composeLegacyPopOut(options) };
}

async function composeLegacyPopOut(options: {
  canvas: HTMLCanvasElement;
  originalSrc: string;
  cutoutSrc: string;
  preset: PopOutPreset;
}): Promise<string> {
  const original = await loadImage(options.originalSrc);
  const cutout = await loadImage(options.cutoutSrc);

  const canvasW = original.naturalWidth || original.width;
  const canvasH = original.naturalHeight || original.height;
  options.canvas.width = canvasW;
  options.canvas.height = canvasH;

  const ctx = options.canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable");

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const layout = resolvePopOutLayout(canvasW, canvasH, options.preset);
  const { card, window, config, rotationDeg, cornerRadiusPx, subjectLiftPx } =
    layout;

  const gradient = ctx.createLinearGradient(0, 0, canvasW, canvasH);
  gradient.addColorStop(0, config.stageBackground);
  gradient.addColorStop(1, "#050505");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvasW, canvasH);

  const cx = card.x + card.w / 2;
  const cy = card.y + card.h / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.translate(-cx, -cy);

  ctx.save();
  ctx.fillStyle = config.contactShadow.color;
  ctx.beginPath();
  ctx.ellipse(
    cx,
    card.y + card.h + card.h * config.contactShadow.offsetY,
    (card.w * config.contactShadow.widthRatio) / 2,
    (card.h * config.contactShadow.heightRatio) / 2,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.shadowColor = config.shadow.color;
  ctx.shadowBlur = config.shadow.blur * (canvasW / 1000);
  ctx.shadowOffsetX = config.shadow.offsetX * (canvasW / 1000);
  ctx.shadowOffsetY = config.shadow.offsetY * (canvasW / 1000);
  roundRectPath(ctx, card.x, card.y, card.w, card.h, cornerRadiusPx);
  ctx.fillStyle = config.frameColor;
  ctx.fill();
  ctx.restore();

  roundRectPath(ctx, card.x, card.y, card.w, card.h, cornerRadiusPx);
  ctx.fillStyle = config.frameColor;
  ctx.fill();

  const fitBox = {
    x: window.x,
    y: window.y - subjectLiftPx,
    w: window.w,
    h: window.h + subjectLiftPx,
  };
  const fit = containFit(original.width, original.height, fitBox);

  ctx.save();
  ctx.beginPath();
  ctx.rect(window.x, window.y, window.w, window.h);
  ctx.clip();
  ctx.drawImage(original, fit.x, fit.y, fit.w, fit.h);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, canvasW, canvasH);
  ctx.rect(card.x, window.y, window.x - card.x, card.y + card.h - window.y);
  ctx.rect(
    window.x + window.w,
    window.y,
    card.x + card.w - (window.x + window.w),
    card.y + card.h - window.y
  );
  ctx.rect(
    card.x,
    window.y + window.h,
    card.w,
    card.y + card.h - (window.y + window.h)
  );
  ctx.clip("evenodd");
  ctx.drawImage(cutout, fit.x, fit.y, fit.w, fit.h);
  ctx.restore();

  ctx.restore();

  return options.canvas.toDataURL("image/png");
}
