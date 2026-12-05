import { loadDrawable } from "./image-source";

export type CutoutExportFormat = "image/png" | "image/webp" | "image/jpeg";

export interface CutoutExportSize {
  id: string;
  label: string;
  width: number;
  height: number;
}

export const CUTOUT_EXPORT_SIZES: CutoutExportSize[] = [
  { id: "original", label: "Original dimensions", width: 0, height: 0 },
  { id: "square", label: "1080 × 1080", width: 1080, height: 1080 },
  { id: "portrait", label: "1080 × 1350", width: 1080, height: 1350 },
  { id: "story", label: "1080 × 1920", width: 1080, height: 1920 },
  { id: "landscape", label: "1920 × 1080", width: 1920, height: 1080 },
  { id: "custom", label: "Custom", width: 1080, height: 1080 },
];

function approxBytes(dataUrl: string) {
  const b64 = dataUrl.split(",")[1] || "";
  return Math.round((b64.length * 3) / 4);
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Export a cutout. PNG/WebP keep alpha. JPEG composites onto a solid colour
 * (JPEG has no alpha). Does not invent “AI upscale” — only resizes.
 */
export async function exportCutout(options: {
  cutoutSrc: string;
  format: CutoutExportFormat;
  size: CutoutExportSize;
  customWidth?: number;
  customHeight?: number;
  quality?: number;
  /** Required for JPEG; ignored for PNG/WebP transparency */
  jpegBackground?: string;
  onProgress?: (phase: string) => void;
}): Promise<{ dataUrl: string; filename: string; bytes: number }> {
  if (!options.cutoutSrc) {
    throw new Error("Missing cutout image for export.");
  }

  options.onProgress?.("Loading cutout…");
  const loaded = await loadDrawable(options.cutoutSrc);
  try {
    const srcW = loaded.width;
    const srcH = loaded.height;

    let targetW =
      options.size.id === "custom" && options.customWidth
        ? options.customWidth
        : options.size.width > 0
          ? options.size.width
          : srcW;
    let targetH =
      options.size.id === "custom" && options.customHeight
        ? options.customHeight
        : options.size.height > 0
          ? options.size.height
          : srcH;

    targetW = Math.max(1, Math.min(8192, Math.round(targetW)));
    targetH = Math.max(1, Math.min(8192, Math.round(targetH)));

    options.onProgress?.("Compositing…");
    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable on this device.");

    if (options.format === "image/jpeg") {
      ctx.fillStyle = options.jpegBackground || "#ffffff";
      ctx.fillRect(0, 0, targetW, targetH);
    } else {
      // Keep true transparent pixels for PNG / WebP (do not fill white).
      ctx.clearRect(0, 0, targetW, targetH);
    }

    const sameSize = targetW === srcW && targetH === srcH;
    if (sameSize) {
      // 1:1 — avoid smoothing that can soften alpha fringes.
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(loaded.source, 0, 0);
    } else {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      // Contain-fit into target (preserve aspect; letterbox transparent / bg fill)
      const scale = Math.min(targetW / srcW, targetH / srcH);
      const dw = srcW * scale;
      const dh = srcH * scale;
      const dx = (targetW - dw) / 2;
      const dy = (targetH - dh) / 2;
      ctx.drawImage(loaded.source, dx, dy, dw, dh);
    }

    options.onProgress?.("Encoding…");
    const quality = options.quality ?? 0.92;
    let dataUrl: string;
    try {
      dataUrl =
        options.format === "image/png"
          ? canvas.toDataURL("image/png")
          : canvas.toDataURL(options.format, quality);
    } catch {
      if (options.format === "image/webp") {
        throw new Error(
          "WebP export is not supported in this browser. Try PNG or JPEG."
        );
      }
      throw new Error(
        "Could not encode the cutout. Try PNG or a smaller export size."
      );
    }

    if (!dataUrl || dataUrl.length < 64) {
      throw new Error("Export produced an empty file. Try PNG.");
    }

    options.onProgress?.("Download ready");
    const ext =
      options.format === "image/png"
        ? "png"
        : options.format === "image/webp"
          ? "webp"
          : "jpg";
    const filename = `fayframe-cutout-${targetW}x${targetH}.${ext}`;
    return { dataUrl, filename, bytes: approxBytes(dataUrl) };
  } finally {
    loaded.close();
  }
}
