import type { TextSet } from "./types";

export interface ComposeOptions {
  canvas: HTMLCanvasElement;
  backgroundSrc: string;
  foregroundSrc: string | null;
  textSets: TextSet[];
  /** Extra draw pass after text, before foreground (frames, posters). */
  drawMidground?: (ctx: CanvasRenderingContext2D, width: number, height: number) => void;
  /** Extra draw pass after foreground (stickers, overlays). */
  drawOverlay?: (ctx: CanvasRenderingContext2D, width: number, height: number) => void;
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

function drawTextSets(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  textSets: TextSet[]
) {
  textSets.forEach((textSet) => {
    ctx.save();
    ctx.font = `${textSet.fontWeight} ${textSet.fontSize * 3}px ${textSet.fontFamily}`;
    ctx.fillStyle = textSet.color;
    ctx.globalAlpha = textSet.opacity;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing =
      `${textSet.letterSpacing}px`;

    const x = (canvas.width * (textSet.left + 50)) / 100;
    const y = (canvas.height * (50 - textSet.top)) / 100;
    ctx.translate(x, y);

    const tiltXRad = (-textSet.tiltX * Math.PI) / 180;
    const tiltYRad = (-textSet.tiltY * Math.PI) / 180;
    ctx.transform(Math.cos(tiltYRad), 0, 0, Math.cos(tiltXRad), 0, 0);
    ctx.rotate((textSet.rotation * Math.PI) / 180);

    if (textSet.letterSpacing === 0) {
      ctx.fillText(textSet.text, 0, 0);
    } else {
      const chars = textSet.text.split("");
      const totalWidth = chars.reduce((width, char, i) => {
        const charWidth = ctx.measureText(char).width;
        return width + charWidth + (i < chars.length - 1 ? textSet.letterSpacing : 0);
      }, 0);
      let currentX = -totalWidth / 2;
      chars.forEach((char) => {
        const charWidth = ctx.measureText(char).width;
        ctx.fillText(char, currentX + charWidth / 2, 0);
        currentX += charWidth + textSet.letterSpacing;
      });
    }
    ctx.restore();
  });
}

/**
 * Preserves the original Text Behind composition order:
 * background → (optional midground) → text → foreground cutout → (optional overlay)
 */
export async function composeScene(options: ComposeOptions): Promise<string> {
  const { canvas, backgroundSrc, foregroundSrc, textSets, drawMidground, drawOverlay } =
    options;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  const bgImg = await loadImage(backgroundSrc);
  canvas.width = bgImg.width;
  canvas.height = bgImg.height;
  ctx.drawImage(bgImg, 0, 0, canvas.width, canvas.height);

  if (drawMidground) {
    drawMidground(ctx, canvas.width, canvas.height);
  }

  drawTextSets(ctx, canvas, textSets);

  if (foregroundSrc) {
    const fg = await loadImage(foregroundSrc);
    ctx.drawImage(fg, 0, 0, canvas.width, canvas.height);
  }

  if (drawOverlay) {
    drawOverlay(ctx, canvas.width, canvas.height);
  }

  return canvas.toDataURL("image/png");
}

export function triggerDownload(dataUrl: string, filename = "fayframe-export.png") {
  const link = document.createElement("a");
  link.download = filename;
  link.href = dataUrl;
  link.click();
}
