import type { ImageViewport, TextSet } from "./types";
import { DEFAULT_IMAGE_VIEWPORT } from "./types";
import { buildCanvasFont, ensureFontsLoaded } from "./font-loader";
import { loadDrawable, type LoadedDrawable } from "./image-source";
import {
  captureCompositionSnapshot,
  compositionStageSize,
  croppedSourceSize,
  textAnchorPx,
  textFontSizePx,
  textLetterSpacingPx,
  textShadowSizePx,
  textStrokeWidthPx,
  type CompositionSnapshot,
  MAX_CANVAS_EDGE,
} from "./composition-geometry";

export interface ComposeOptions {
  canvas: HTMLCanvasElement;
  backgroundSrc: string;
  foregroundSrc: string | null;
  textSets: TextSet[];
  viewport?: ImageViewport;
  /** Uniform downscale for live preview — layout ratios unchanged. */
  maxEdge?: number;
  drawMidground?: (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number
  ) => void;
  drawOverlay?: (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number
  ) => void;
}

/**
 * Compatibility loader returning HTMLImageElement.
 * Prefer {@link loadDrawable} for new compose/export paths.
 */
export async function loadImage(src: string): Promise<HTMLImageElement> {
  const loaded = await loadDrawable(src);
  try {
    if (loaded.source instanceof HTMLImageElement) {
      // Pixels are decoded; closing may revoke a temp object URL safely.
      const img = loaded.source;
      return img;
    }
    const canvas = document.createElement("canvas");
    canvas.width = loaded.width;
    canvas.height = loaded.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D unavailable on this device.");
    ctx.drawImage(loaded.source, 0, 0);
    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob((b) => res(b), "image/png")
    );
    if (!blob || blob.size < 32) {
      throw new Error(
        "Could not read the project image. Re-upload the photo and try again."
      );
    }
    const url = URL.createObjectURL(blob);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(
          new Error(
            "Could not read the project image. Re-upload the photo and try again."
          )
        );
      el.src = url;
    });
    try {
      URL.revokeObjectURL(url);
    } catch {
      /* ignore */
    }
    return img;
  } finally {
    loaded.close();
  }
}

function cssFilter(viewport: ImageViewport): string {
  const parts = [
    `brightness(${viewport.brightness / 100})`,
    `contrast(${viewport.contrast / 100})`,
    `saturate(${viewport.saturation / 100})`,
  ];
  if (viewport.filter === "grayscale") parts.push("grayscale(1)");
  if (viewport.filter === "sepia") parts.push("sepia(0.85)");
  if (viewport.filter === "warm") parts.push("sepia(0.25)", "saturate(1.15)");
  if (viewport.filter === "cool") parts.push("hue-rotate(195deg)", "saturate(0.9)");
  return parts.join(" ");
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split("\n");
  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    if (!paragraph.trim()) {
      lines.push("");
      continue;
    }
    const words = paragraph.split(/\s+/);
    let current = words[0] || "";
    for (let i = 1; i < words.length; i++) {
      const test = `${current} ${words[i]}`;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines.length ? lines : [""];
}

function measureLineWidth(
  ctx: CanvasRenderingContext2D,
  line: string,
  letterSpacing: number
) {
  if (letterSpacing === 0) return ctx.measureText(line).width;
  return line.split("").reduce((width, char, i, chars) => {
    return (
      width +
      ctx.measureText(char).width +
      (i < chars.length - 1 ? letterSpacing : 0)
    );
  }, 0);
}

function drawTextBlock(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  textSet: TextSet
) {
  if (textSet.visible === false) return;

  const stageW = canvas.width;
  const stageH = canvas.height;
  const fontSizePx = textFontSizePx(textSet.fontSize, stageW);
  const letterSpacing = textLetterSpacingPx(textSet.letterSpacing, stageW);
  const strokeW = textStrokeWidthPx(textSet.strokeWidth, stageW);
  const shadowSize = textShadowSizePx(textSet.shadowSize, stageW);
  const glowSize = textShadowSizePx(textSet.glowSize || 0, stageW);
  const extrudeDepth = textStrokeWidthPx(textSet.extrusionDepth || 0, stageW);
  const bgPad = textStrokeWidthPx(textSet.backgroundPadding || 8, stageW);

  ctx.save();
  ctx.font = buildCanvasFont(textSet.fontWeight, fontSizePx, textSet.fontFamily);
  ctx.globalAlpha = textSet.opacity;
  ctx.textAlign = textSet.textAlign || "center";
  ctx.textBaseline = "middle";
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing =
    `${letterSpacing}px`;

  const { x, y } = textAnchorPx(textSet, stageW, stageH);
  ctx.translate(x, y);

  const tiltXRad = (-textSet.tiltX * Math.PI) / 180;
  const tiltYRad = (-textSet.tiltY * Math.PI) / 180;
  ctx.transform(Math.cos(tiltYRad), 0, 0, Math.cos(tiltXRad), 0, 0);
  ctx.rotate((textSet.rotation * Math.PI) / 180);

  const maxWidth = stageW * 0.92;
  const lines = wrapLines(ctx, textSet.text, maxWidth);
  const lineHeight = fontSizePx * (textSet.lineHeight || 1.05);
  const blockHeight = lineHeight * lines.length;
  const blockWidth = Math.max(
    ...lines.map((line) => measureLineWidth(ctx, line, letterSpacing)),
    1
  );

  if (textSet.backgroundColor && textSet.backgroundColor !== "transparent") {
    ctx.fillStyle = textSet.backgroundColor;
    ctx.fillRect(
      -blockWidth / 2 - bgPad,
      -blockHeight / 2 - bgPad,
      blockWidth + bgPad * 2,
      blockHeight + bgPad * 2
    );
  }

  if (textSet.gradientEnabled) {
    const grad = ctx.createLinearGradient(0, -blockHeight / 2, 0, blockHeight / 2);
    grad.addColorStop(0, textSet.color);
    grad.addColorStop(1, textSet.gradientColor2 || textSet.color);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = textSet.color;
  }

  if (glowSize > 0) {
    ctx.shadowColor = textSet.glowColor || textSet.color;
    ctx.shadowBlur = glowSize * 3;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  } else if (shadowSize > 0) {
    ctx.shadowColor = textSet.shadowColor;
    ctx.shadowBlur = shadowSize * 2;
    ctx.shadowOffsetX = shadowSize * 0.35;
    ctx.shadowOffsetY = shadowSize * 0.55;
  }

  let startY = -blockHeight / 2 + lineHeight / 2;

  const paintLine = (line: string, yPos: number, mode: "fill" | "stroke" | "extrude") => {
    const drawGlyph = (char: string, drawX: number) => {
      if (mode === "extrude") {
        ctx.fillStyle = textSet.extrusionColor || "rgba(0,0,0,0.45)";
        for (let d = extrudeDepth; d > 0; d--) {
          ctx.fillText(char, drawX + d * 0.55, yPos + d * 0.55);
        }
        return;
      }
      if (mode === "stroke") {
        ctx.lineWidth = Math.max(1, strokeW * 2);
        ctx.strokeStyle = textSet.strokeColor;
        ctx.lineJoin = "round";
        ctx.strokeText(char, drawX, yPos);
        return;
      }
      if (textSet.gradientEnabled) {
        const grad = ctx.createLinearGradient(
          0,
          -blockHeight / 2,
          0,
          blockHeight / 2
        );
        grad.addColorStop(0, textSet.color);
        grad.addColorStop(1, textSet.gradientColor2 || textSet.color);
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = textSet.color;
      }
      ctx.fillText(char, drawX, yPos);
    };

    if (letterSpacing === 0 && mode !== "extrude") {
      if (mode === "stroke") {
        ctx.lineWidth = Math.max(1, strokeW * 2);
        ctx.strokeStyle = textSet.strokeColor;
        ctx.lineJoin = "round";
        ctx.strokeText(line, 0, yPos);
      } else {
        ctx.fillText(line, 0, yPos);
      }
      return;
    }

    const chars = line.split("");
    const totalWidth = measureLineWidth(ctx, line, letterSpacing);
    let currentX =
      textSet.textAlign === "left"
        ? 0
        : textSet.textAlign === "right"
          ? -totalWidth
          : -totalWidth / 2;
    chars.forEach((char) => {
      const charWidth = ctx.measureText(char).width;
      drawGlyph(char, currentX + charWidth / 2);
      currentX += charWidth + letterSpacing;
    });
  };

  lines.forEach((line) => {
    if (extrudeDepth > 0) {
      paintLine(line, startY, "extrude");
    }
    if (strokeW > 0 && textSet.strokeColor !== "transparent") {
      paintLine(line, startY, "stroke");
    }
    paintLine(line, startY, "fill");
    startY += lineHeight;
  });

  ctx.restore();
}

function drawTextSets(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  textSets: TextSet[],
  depth: "behind" | "front"
) {
  textSets
    .filter((t) => (t.depth || "behind") === depth)
    .slice()
    .sort((a, b) => (a.zIndex || a.id) - (b.zIndex || b.id))
    .forEach((textSet) => drawTextBlock(ctx, canvas, textSet));
}

function applyViewportTransform(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewport: ImageViewport
) {
  const zoom = Math.max(1, Math.min(3, viewport.zoom || 1));
  const ox = ((viewport.offsetX || 0) / 100) * width;
  const oy = ((viewport.offsetY || 0) / 100) * height;
  ctx.translate(width / 2 + ox, height / 2 + oy);
  ctx.rotate(((viewport.rotation || 0) * Math.PI) / 180);
  ctx.scale(
    zoom * (viewport.flipH ? -1 : 1),
    zoom * (viewport.flipV ? -1 : 1)
  );
  ctx.translate(-width / 2, -height / 2);
}

export type ComposeResult = {
  width: number;
  height: number;
  revision?: number;
};

/**
 * Single composition renderer used by live preview and export.
 * Layer order: background → behind text → midground → subject cutout → front text → overlay.
 */
export async function composeScene(
  options: ComposeOptions
): Promise<ComposeResult> {
  const {
    canvas,
    backgroundSrc,
    foregroundSrc,
    textSets,
    drawMidground,
    drawOverlay,
  } = options;
  const viewport = { ...DEFAULT_IMAGE_VIEWPORT, ...(options.viewport || {}) };
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  await ensureFontsLoaded(
    textSets.map((t) => t.fontFamily),
    { weight: 700, sizePx: 72 }
  );
  if (typeof document !== "undefined" && "fonts" in document) {
    try {
      await document.fonts.ready;
    } catch {
      /* continue best-effort */
    }
  }

  let bg: LoadedDrawable | null = null;
  let fg: LoadedDrawable | null = null;
  try {
    bg = await loadDrawable(backgroundSrc);
    const srcW = bg.width;
    const srcH = bg.height;
    if (!(srcW > 0 && srcH > 0)) {
      throw new Error(
        "Source image has invalid dimensions. The preview drawable may be stale — re-open the photo."
      );
    }

    const { cropX, cropY, cropW, cropH } = croppedSourceSize(
      srcW,
      srcH,
      viewport
    );
    const stage = compositionStageSize(
      cropW,
      cropH,
      options.maxEdge ?? MAX_CANVAS_EDGE
    );

    canvas.width = stage.width;
    canvas.height = stage.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.filter = cssFilter(viewport);
    applyViewportTransform(ctx, canvas.width, canvas.height, viewport);

    ctx.drawImage(
      bg.source,
      cropX,
      cropY,
      cropW,
      cropH,
      0,
      0,
      canvas.width,
      canvas.height
    );

    ctx.filter = "none";
    drawTextSets(ctx, canvas, textSets, "behind");

    if (drawMidground) {
      drawMidground(ctx, canvas.width, canvas.height);
    }

    if (foregroundSrc) {
      fg = await loadDrawable(foregroundSrc);
      ctx.filter = cssFilter(viewport);
      // Prefer matching the background crop in source space; if the cutout
      // bitmap size differs, remap the crop fractions onto the cutout grid.
      const fgCrop = croppedSourceSize(fg.width, fg.height, viewport);
      ctx.drawImage(
        fg.source,
        fgCrop.cropX,
        fgCrop.cropY,
        fgCrop.cropW,
        fgCrop.cropH,
        0,
        0,
        canvas.width,
        canvas.height
      );
      ctx.filter = "none";
    }

    drawTextSets(ctx, canvas, textSets, "front");

    if (drawOverlay) {
      drawOverlay(ctx, canvas.width, canvas.height);
    }

    ctx.restore();

    if (!canvas.width || !canvas.height) {
      throw new Error("Composition canvas has zero size.");
    }

    return { width: canvas.width, height: canvas.height };
  } finally {
    bg?.close();
    fg?.close();
  }
}

/**
 * Canonical entry: preview and export both call this with an immutable snapshot.
 */
export async function renderComposition(
  snapshot: CompositionSnapshot,
  canvas: HTMLCanvasElement,
  outputOptions?: { maxEdge?: number }
): Promise<ComposeResult> {
  const textSets = snapshot.showBefore ? [] : snapshot.textSets;
  const foregroundSrc = snapshot.showBefore ? null : snapshot.foregroundSrc;
  const result = await composeScene({
    canvas,
    backgroundSrc: snapshot.backgroundSrc,
    foregroundSrc,
    textSets,
    viewport: snapshot.viewport,
    maxEdge: outputOptions?.maxEdge,
  });
  return { ...result, revision: snapshot.revision };
}

export { captureCompositionSnapshot };
export type { CompositionSnapshot };

export function triggerDownload(
  href: string,
  filename = "fayframe-export.png"
) {
  const link = document.createElement("a");
  link.download = filename;
  link.href = href;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  if (href.startsWith("blob:")) {
    // Revoke after the browser has a chance to start the download.
    window.setTimeout(() => {
      try {
        URL.revokeObjectURL(href);
      } catch {
        /* ignore */
      }
    }, 4_000);
  }
}

/** CSS filter string for live preview (matches compose). */
export function viewportCssFilter(viewport: ImageViewport): string {
  return cssFilter({ ...DEFAULT_IMAGE_VIEWPORT, ...viewport });
}
