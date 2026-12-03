import type { ImageViewport, TextSet } from "./types";
import { DEFAULT_IMAGE_VIEWPORT } from "./types";

export interface ComposeOptions {
  canvas: HTMLCanvasElement;
  backgroundSrc: string;
  foregroundSrc: string | null;
  textSets: TextSet[];
  viewport?: ImageViewport;
  /** Extra draw pass after text-behind, before foreground (frames, posters). */
  drawMidground?: (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number
  ) => void;
  /** Extra draw pass after foreground (stickers, overlays). */
  drawOverlay?: (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number
  ) => void;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function clampCrop(v: number) {
  return Math.max(0, Math.min(0.35, v));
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

function drawTextBlock(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  textSet: TextSet
) {
  if (textSet.visible === false) return;

  ctx.save();
  const fontSizePx = textSet.fontSize * 3;
  ctx.font = `${textSet.fontWeight} ${fontSizePx}px ${textSet.fontFamily}`;
  ctx.fillStyle = textSet.color;
  ctx.globalAlpha = textSet.opacity;
  ctx.textAlign = textSet.textAlign || "center";
  ctx.textBaseline = "middle";
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing =
    `${textSet.letterSpacing}px`;

  if (textSet.shadowSize > 0) {
    ctx.shadowColor = textSet.shadowColor;
    ctx.shadowBlur = textSet.shadowSize * 2;
    ctx.shadowOffsetX = textSet.shadowSize * 0.35;
    ctx.shadowOffsetY = textSet.shadowSize * 0.55;
  }

  const x = (canvas.width * (textSet.left + 50)) / 100;
  const y = (canvas.height * (50 - textSet.top)) / 100;
  ctx.translate(x, y);

  const tiltXRad = (-textSet.tiltX * Math.PI) / 180;
  const tiltYRad = (-textSet.tiltY * Math.PI) / 180;
  ctx.transform(Math.cos(tiltYRad), 0, 0, Math.cos(tiltXRad), 0, 0);
  ctx.rotate((textSet.rotation * Math.PI) / 180);

  const maxWidth = canvas.width * 0.92;
  const lines = wrapLines(ctx, textSet.text, maxWidth);
  const lineHeight = fontSizePx * (textSet.lineHeight || 1.05);
  const blockHeight = lineHeight * lines.length;
  let startY = -blockHeight / 2 + lineHeight / 2;

  lines.forEach((line) => {
    if (textSet.strokeWidth > 0 && textSet.strokeColor !== "transparent") {
      ctx.lineWidth = textSet.strokeWidth * 2;
      ctx.strokeStyle = textSet.strokeColor;
      ctx.lineJoin = "round";
      if (textSet.letterSpacing === 0) {
        ctx.strokeText(line, 0, startY);
      }
    }

    if (textSet.letterSpacing === 0) {
      ctx.fillText(line, 0, startY);
    } else {
      const chars = line.split("");
      const totalWidth = chars.reduce((width, char, i) => {
        const charWidth = ctx.measureText(char).width;
        return (
          width +
          charWidth +
          (i < chars.length - 1 ? textSet.letterSpacing : 0)
        );
      }, 0);
      let currentX =
        textSet.textAlign === "left"
          ? 0
          : textSet.textAlign === "right"
            ? -totalWidth
            : -totalWidth / 2;
      chars.forEach((char) => {
        const charWidth = ctx.measureText(char).width;
        const drawX = currentX + charWidth / 2;
        if (textSet.strokeWidth > 0 && textSet.strokeColor !== "transparent") {
          ctx.lineWidth = textSet.strokeWidth * 2;
          ctx.strokeStyle = textSet.strokeColor;
          ctx.lineJoin = "round";
          ctx.strokeText(char, drawX, startY);
        }
        ctx.fillText(char, drawX, startY);
        currentX += charWidth + textSet.letterSpacing;
      });
    }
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
  ctx.scale(zoom, zoom);
  ctx.translate(-width / 2, -height / 2);
}

/**
 * Text Behind composition order:
 * background → behind text → (optional midground) → foreground cutout → front text → overlay
 *
 * Crop/zoom/pan apply identically to original and cutout so they stay locked.
 */
export async function composeScene(options: ComposeOptions): Promise<string> {
  const {
    canvas,
    backgroundSrc,
    foregroundSrc,
    textSets,
    drawMidground,
    drawOverlay,
  } = options;
  const viewport = options.viewport || DEFAULT_IMAGE_VIEWPORT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  const bgImg = await loadImage(backgroundSrc);
  const srcW = bgImg.naturalWidth || bgImg.width;
  const srcH = bgImg.naturalHeight || bgImg.height;

  const cL = clampCrop(viewport.cropLeft || 0);
  const cR = clampCrop(viewport.cropRight || 0);
  const cT = clampCrop(viewport.cropTop || 0);
  const cB = clampCrop(viewport.cropBottom || 0);

  const cropX = srcW * cL;
  const cropY = srcH * cT;
  const cropW = Math.max(1, srcW * (1 - cL - cR));
  const cropH = Math.max(1, srcH * (1 - cT - cB));

  canvas.width = Math.round(cropW);
  canvas.height = Math.round(cropH);

  ctx.save();
  applyViewportTransform(ctx, canvas.width, canvas.height, viewport);

  ctx.drawImage(
    bgImg,
    cropX,
    cropY,
    cropW,
    cropH,
    0,
    0,
    canvas.width,
    canvas.height
  );

  drawTextSets(ctx, canvas, textSets, "behind");

  if (drawMidground) {
    drawMidground(ctx, canvas.width, canvas.height);
  }

  if (foregroundSrc) {
    const fg = await loadImage(foregroundSrc);
    ctx.drawImage(
      fg,
      cropX,
      cropY,
      cropW,
      cropH,
      0,
      0,
      canvas.width,
      canvas.height
    );
  }

  drawTextSets(ctx, canvas, textSets, "front");

  if (drawOverlay) {
    drawOverlay(ctx, canvas.width, canvas.height);
  }

  ctx.restore();

  return canvas.toDataURL("image/png");
}

export function triggerDownload(
  dataUrl: string,
  filename = "fayframe-export.png"
) {
  const link = document.createElement("a");
  link.download = filename;
  link.href = dataUrl;
  link.click();
}
