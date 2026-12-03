import { composeScene, triggerDownload } from "./compose";
import type { ImageViewport, TextSet } from "./types";
import { DEFAULT_IMAGE_VIEWPORT } from "./types";

export type ExportFormat = "image/png" | "image/jpeg" | "image/webp";

export interface ExportSize {
  id: string;
  label: string;
  width: number;
  height: number;
}

export const EXPORT_SIZES: ExportSize[] = [
  { id: "square", label: "1080 × 1080", width: 1080, height: 1080 },
  { id: "portrait", label: "1080 × 1350", width: 1080, height: 1350 },
  { id: "story", label: "1080 × 1920", width: 1080, height: 1920 },
  { id: "landscape", label: "1920 × 1080", width: 1920, height: 1080 },
  { id: "original", label: "Original photo size", width: 0, height: 0 },
];

export const EXPORT_FORMATS: { id: ExportFormat; label: string; ext: string }[] =
  [
    { id: "image/png", label: "PNG", ext: "png" },
    { id: "image/jpeg", label: "JPEG", ext: "jpg" },
    { id: "image/webp", label: "WebP", ext: "webp" },
  ];

/**
 * Compose Text Behind at full photo resolution, then letterbox/cover into
 * the requested export size. Preview and export share composeScene().
 */
export async function exportTextBehind(options: {
  canvas: HTMLCanvasElement;
  backgroundSrc: string;
  foregroundSrc: string | null;
  textSets: TextSet[];
  size: ExportSize;
  format: ExportFormat;
  quality?: number;
  viewport?: ImageViewport;
}): Promise<{ dataUrl: string; filename: string }> {
  // Wait for fonts used in text layers.
  if (typeof document !== "undefined" && "fonts" in document) {
    try {
      await document.fonts.ready;
    } catch {
      /* ignore */
    }
  }

  const fullResUrl = await composeScene({
    canvas: options.canvas,
    backgroundSrc: options.backgroundSrc,
    foregroundSrc: options.foregroundSrc,
    textSets: options.textSets,
    viewport: options.viewport || DEFAULT_IMAGE_VIEWPORT,
  });

  const img = await loadImage(fullResUrl);
  const targetW =
    options.size.width > 0 ? options.size.width : img.naturalWidth || img.width;
  const targetH =
    options.size.height > 0
      ? options.size.height
      : img.naturalHeight || img.height;

  options.canvas.width = targetW;
  options.canvas.height = targetH;
  const ctx = options.canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable");

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Cover-fit into export frame (centre crop) so social sizes stay full-bleed.
  const scale = Math.max(targetW / img.width, targetH / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  const dx = (targetW - dw) / 2;
  const dy = (targetH - dh) / 2;

  if (options.format === "image/jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetW, targetH);
  } else {
    ctx.clearRect(0, 0, targetW, targetH);
  }

  ctx.drawImage(img, dx, dy, dw, dh);

  const format = options.format;
  const dataUrl =
    format === "image/png"
      ? options.canvas.toDataURL("image/png")
      : options.canvas.toDataURL(format, options.quality ?? 0.92);

  const ext =
    EXPORT_FORMATS.find((f) => f.id === format)?.ext || "png";
  const filename = `fayframe-text-behind-${targetW}x${targetH}.${ext}`;
  return { dataUrl, filename };
}

export function downloadExport(dataUrl: string, filename: string) {
  triggerDownload(dataUrl, filename);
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
