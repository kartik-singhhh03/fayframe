import type { PopOutPreset } from "./types";
import { containFit, roundRectPath } from "./geometry";
import { resolvePopOutLayout } from "./popout-templates";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Professional pop-out composition:
 * 1) Stage background
 * 2) Contact + drop shadows
 * 3) Frame card
 * 4) Original photo clipped to the frame window (aligned contain-fit)
 * 5) Cutout with the SAME fit, clipped so it may cover the top border and
 *    extend above the card — never paint over left/right/bottom borders
 */
export async function composePopOut(options: {
  canvas: HTMLCanvasElement;
  originalSrc: string;
  cutoutSrc: string;
  preset: PopOutPreset;
}): Promise<string> {
  const original = await loadImage(options.originalSrc);
  const cutout = await loadImage(options.cutoutSrc);

  // Export canvas matches source photo resolution for HD output.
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

  // Stage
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

  // Contact shadow (soft ellipse under card)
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

  // Drop shadow
  ctx.save();
  ctx.shadowColor = config.shadow.color;
  ctx.shadowBlur = config.shadow.blur * (canvasW / 1000);
  ctx.shadowOffsetX = config.shadow.offsetX * (canvasW / 1000);
  ctx.shadowOffsetY = config.shadow.offsetY * (canvasW / 1000);
  roundRectPath(ctx, card.x, card.y, card.w, card.h, cornerRadiusPx);
  ctx.fillStyle = config.frameColor;
  ctx.fill();
  ctx.restore();

  // Frame body (crisp, no shadow)
  roundRectPath(ctx, card.x, card.y, card.w, card.h, cornerRadiusPx);
  ctx.fillStyle = config.frameColor;
  ctx.fill();

  // Photo fit — lifted slightly so the subject sits ready to break the top edge
  const fitBox = {
    x: window.x,
    y: window.y - subjectLiftPx,
    w: window.w,
    h: window.h + subjectLiftPx,
  };
  const fit = containFit(original.width, original.height, fitBox);

  // Original clipped to window
  ctx.save();
  ctx.beginPath();
  ctx.rect(window.x, window.y, window.w, window.h);
  ctx.clip();
  ctx.drawImage(original, fit.x, fit.y, fit.w, fit.h);
  ctx.restore();

  // Subtle inner window shade
  ctx.save();
  ctx.beginPath();
  ctx.rect(window.x, window.y, window.w, window.h);
  ctx.clip();
  const shade = ctx.createLinearGradient(window.x, window.y, window.x, window.y + window.h);
  shade.addColorStop(0, "rgba(0,0,0,0.08)");
  shade.addColorStop(0.35, "rgba(0,0,0,0)");
  shade.addColorStop(1, "rgba(0,0,0,0.12)");
  ctx.fillStyle = shade;
  ctx.fillRect(window.x, window.y, window.w, window.h);
  ctx.restore();

  // Cutout: same fit; allow paint in window + above card / over top border only
  ctx.save();
  ctx.beginPath();
  // Full canvas, then subtract left/right/bottom border bands of the card
  ctx.rect(0, 0, canvasW, canvasH);
  // Punch out left border
  ctx.rect(card.x, window.y, window.x - card.x, card.y + card.h - window.y);
  // Punch out right border
  ctx.rect(
    window.x + window.w,
    window.y,
    card.x + card.w - (window.x + window.w),
    card.y + card.h - window.y
  );
  // Punch out bottom border
  ctx.rect(
    card.x,
    window.y + window.h,
    card.w,
    card.y + card.h - (window.y + window.h)
  );
  ctx.clip("evenodd");

  ctx.drawImage(cutout, fit.x, fit.y, fit.w, fit.h);

  // Soft contact shadow where subject meets the top border
  const edgeY = card.y;
  const edgeGrad = ctx.createLinearGradient(0, edgeY - 8, 0, edgeY + 18);
  edgeGrad.addColorStop(0, "rgba(0,0,0,0)");
  edgeGrad.addColorStop(0.45, "rgba(0,0,0,0.18)");
  edgeGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(fit.x, edgeY - 10, fit.w, 28);
  ctx.globalCompositeOperation = "source-over";
  ctx.restore();

  ctx.restore(); // end rotation

  return options.canvas.toDataURL("image/png");
}
