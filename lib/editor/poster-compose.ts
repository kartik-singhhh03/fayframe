import type { PosterTemplate } from "@/constants/templates";
import { containFit } from "./geometry";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export async function composePoster(options: {
  canvas: HTMLCanvasElement;
  originalSrc: string;
  cutoutSrc: string | null;
  template: PosterTemplate;
}): Promise<string> {
  const original = await loadImage(options.originalSrc);
  const cutout = options.cutoutSrc ? await loadImage(options.cutoutSrc) : null;

  const w = original.naturalWidth || original.width;
  const h = original.naturalHeight || original.height;
  options.canvas.width = w;
  options.canvas.height = h;
  const ctx = options.canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable");

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Stage fill
  ctx.fillStyle = options.template.background;
  ctx.fillRect(0, 0, w, h);

  // Soft vignette panel
  const panel = {
    x: w * 0.06,
    y: h * 0.08,
    w: w * 0.88,
    h: h * 0.72,
  };
  ctx.fillStyle = "rgba(255,255,255,0.03)";
  ctx.fillRect(panel.x, panel.y, panel.w, panel.h);

  const fit = containFit(original.width, original.height, panel);
  ctx.drawImage(original, fit.x, fit.y, fit.w, fit.h);

  // Accent bar
  ctx.fillStyle = options.template.accent;
  ctx.globalAlpha = 0.9;
  ctx.fillRect(0, h * 0.78, w, h * 0.006);
  ctx.globalAlpha = 1;

  if (cutout) {
    ctx.drawImage(cutout, fit.x, fit.y, fit.w, fit.h);
  }

  // Typography
  ctx.textAlign = "center";
  ctx.fillStyle = options.template.accent;
  ctx.font = `800 ${Math.round(w * 0.07)}px Syne, Arial Black, sans-serif`;
  ctx.fillText(options.template.headline, w / 2, h * 0.88);

  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ctx.font = `600 ${Math.round(w * 0.022)}px Figtree, Arial, sans-serif`;
  ctx.letterSpacing = "0.2em";
  ctx.fillText(options.template.subhead, w / 2, h * 0.93);

  // Safe footer label
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.font = `500 ${Math.round(w * 0.014)}px Figtree, Arial, sans-serif`;
  ctx.fillText(options.template.exportLabel, w / 2, h * 0.97);

  return options.canvas.toDataURL("image/png");
}
