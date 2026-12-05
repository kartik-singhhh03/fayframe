import { jsPDF } from "jspdf";
import {
  captureCompositionSnapshot,
  renderComposition,
  triggerDownload,
  type CompositionSnapshot,
} from "./compose";
import type { ImageViewport, TextSet } from "./types";
import { logExportDiag } from "./image-source";
import {
  fitSourceToDest,
  resolveExportDimensions,
  type FitMode,
} from "./composition-geometry";

export type ExportFormat =
  | "image/png"
  | "image/jpeg"
  | "image/webp"
  | "application/pdf";

export interface ExportSize {
  id: string;
  label: string;
  width: number;
  height: number;
  /** PDF page size in mm when format is PDF */
  pdfMm?: { w: number; h: number };
  category: "social" | "print" | "custom" | "original";
}

export const EXPORT_SIZES: ExportSize[] = [
  {
    id: "square",
    label: "Instagram square 1080 × 1080",
    width: 1080,
    height: 1080,
    category: "social",
  },
  {
    id: "portrait",
    label: "Instagram portrait 1080 × 1350",
    width: 1080,
    height: 1350,
    category: "social",
  },
  {
    id: "story",
    label: "Instagram story 1080 × 1920",
    width: 1080,
    height: 1920,
    category: "social",
  },
  {
    id: "landscape",
    label: "YouTube thumbnail 1920 × 1080",
    width: 1920,
    height: 1080,
    category: "social",
  },
  {
    id: "original",
    label: "Original photo size",
    width: 0,
    height: 0,
    category: "original",
  },
  {
    id: "custom",
    label: "Custom dimensions",
    width: 1080,
    height: 1080,
    category: "custom",
  },
  {
    id: "a4-portrait",
    label: "A4 portrait PDF",
    width: 2480,
    height: 3508,
    pdfMm: { w: 210, h: 297 },
    category: "print",
  },
  {
    id: "a4-landscape",
    label: "A4 landscape PDF",
    width: 3508,
    height: 2480,
    pdfMm: { w: 297, h: 210 },
    category: "print",
  },
  {
    id: "a5",
    label: "A5 PDF",
    width: 1748,
    height: 2480,
    pdfMm: { w: 148, h: 210 },
    category: "print",
  },
];

export const EXPORT_FORMATS: {
  id: ExportFormat;
  label: string;
  ext: string;
  pro?: boolean;
}[] = [
  { id: "image/png", label: "PNG", ext: "png" },
  { id: "image/jpeg", label: "JPEG", ext: "jpg" },
  { id: "image/webp", label: "WebP", ext: "webp" },
  { id: "application/pdf", label: "PDF", ext: "pdf", pro: true },
];

function approxBytesFromDataUrl(dataUrl: string) {
  const base64 = dataUrl.split(",")[1] || "";
  return Math.round((base64.length * 3) / 4);
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size < 32) {
            reject(
              new Error(
                "Export produced an empty file. Try PNG or a smaller size."
              )
            );
            return;
          }
          resolve(blob);
        },
        type,
        quality
      );
    } catch (e) {
      reject(
        e instanceof Error
          ? e
          : new Error("This browser could not encode the export format.")
      );
    }
  });
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Compose Text Behind from an immutable snapshot, then FIT (contain) into the
 * requested export size. Preview uses the same renderComposition().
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
  customWidth?: number;
  customHeight?: number;
  /** Prefer passing a snapshot captured at Download click. */
  snapshot?: CompositionSnapshot;
  /** Default contain — never silent zoom/crop. */
  fitMode?: FitMode;
  onProgress?: (phase: string) => void;
}): Promise<{
  dataUrl: string;
  filename: string;
  bytes: number;
  width: number;
  height: number;
  revision: number;
  textFingerprint: string;
}> {
  const snapshot =
    options.snapshot ||
    captureCompositionSnapshot({
      backgroundSrc: options.backgroundSrc,
      foregroundSrc: options.foregroundSrc,
      textSets: options.textSets,
      viewport: options.viewport,
    });

  const textFingerprint = snapshot.textSets
    .map((t) => `${t.id}:${t.text}`)
    .join("|");

  options.onProgress?.("Waiting for fonts…");
  try {
    const { ensureFontsLoaded } = await import("@/lib/editor/font-loader");
    await ensureFontsLoaded(
      snapshot.textSets.map((t) => t.fontFamily),
      { weight: 700, sizePx: 96 }
    );
    if (typeof document !== "undefined" && "fonts" in document) {
      await document.fonts.ready;
    }
  } catch {
    /* renderComposition also ensures fonts */
  }

  if (!options.canvas) {
    throw new Error("Export canvas is not ready. Close the dialog and try again.");
  }
  if (!snapshot.backgroundSrc) {
    throw new Error("No photo in the project. Upload an image before exporting.");
  }

  options.onProgress?.("Rendering composition…");
  const fullCanvas = document.createElement("canvas");
  const outputCanvas = options.canvas;

  const composed = await renderComposition(snapshot, fullCanvas);

  logExportDiag({
    phase: "composed",
    width: composed.width,
    height: composed.height,
  });

  const dims = resolveExportDimensions({
    composedW: composed.width,
    composedH: composed.height,
    sizeId: options.size.id,
    sizeWidth: options.size.width,
    sizeHeight: options.size.height,
    customWidth: options.customWidth,
    customHeight: options.customHeight,
  });
  const targetW = dims.width;
  const targetH = dims.height;
  const fitMode: FitMode = options.fitMode || "contain";

  options.onProgress?.("Scaling export…");
  const sameSize =
    targetW === composed.width && targetH === composed.height;
  let encodeCanvas = fullCanvas;

  if (!sameSize) {
    outputCanvas.width = targetW;
    outputCanvas.height = targetH;
    const ctx = outputCanvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D unavailable on this device.");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    if (
      options.format === "image/jpeg" ||
      options.format === "application/pdf"
    ) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, targetW, targetH);
    } else {
      ctx.clearRect(0, 0, targetW, targetH);
    }

    const fitted = fitSourceToDest(
      composed.width,
      composed.height,
      targetW,
      targetH,
      fitMode
    );
    ctx.drawImage(
      fullCanvas,
      fitted.dx,
      fitted.dy,
      fitted.dw,
      fitted.dh
    );
    encodeCanvas = outputCanvas;
  } else if (
    options.format === "image/jpeg" ||
    options.format === "application/pdf"
  ) {
    outputCanvas.width = targetW;
    outputCanvas.height = targetH;
    const ctx = outputCanvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D unavailable on this device.");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(fullCanvas, 0, 0);
    encodeCanvas = outputCanvas;
  }

  if (encodeCanvas.width !== targetW || encodeCanvas.height !== targetH) {
    // Original-size path uses fullCanvas — dimensions must still match targets.
    if (sameSize) {
      /* ok */
    } else {
      throw new Error(
        `Export canvas size mismatch (${encodeCanvas.width}×${encodeCanvas.height} ≠ ${targetW}×${targetH}).`
      );
    }
  }

  if (options.format === "application/pdf") {
    options.onProgress?.("Building PDF…");
    const jpegBlob = await canvasToBlob(
      encodeCanvas,
      "image/jpeg",
      options.quality ?? 0.92
    );
    const jpeg = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () =>
        reject(new Error("Could not encode JPEG for PDF."));
      reader.readAsDataURL(jpegBlob);
    });
    const mm = options.size.pdfMm || {
      w: (targetW / 300) * 25.4,
      h: (targetH / 300) * 25.4,
    };
    const orientation = mm.w >= mm.h ? "landscape" : "portrait";
    const pdf = new jsPDF({
      orientation,
      unit: "mm",
      format: [mm.w, mm.h],
      compress: true,
    });
    const margin = 8;
    const maxW = mm.w - margin * 2;
    const maxH = mm.h - margin * 2;
    const pageAspect = mm.w / mm.h;
    const imgAspect = targetW / targetH;
    let drawW = maxW;
    let drawH = maxH;
    if (imgAspect > pageAspect) {
      drawH = maxW / imgAspect;
    } else {
      drawW = maxH * imgAspect;
    }
    const ox = (mm.w - drawW) / 2;
    const oy = (mm.h - drawH) / 2;
    pdf.addImage(jpeg, "JPEG", ox, oy, drawW, drawH, undefined, "FAST");
    const dataUrl = pdf.output("datauristring");
    const filename = `fayframe-text-behind-${options.size.id}.pdf`;
    return {
      dataUrl,
      filename,
      bytes: approxBytesFromDataUrl(dataUrl),
      width: targetW,
      height: targetH,
      revision: snapshot.revision,
      textFingerprint,
    };
  }

  options.onProgress?.("Encoding…");
  const format = options.format;
  let blob: Blob;
  try {
    blob = await canvasToBlob(
      encodeCanvas,
      format,
      format === "image/png" ? undefined : options.quality ?? 0.92
    );
  } catch (encodeErr) {
    if (format === "image/webp") {
      throw new Error(
        "WebP export is not supported in this browser. Try PNG or JPEG."
      );
    }
    throw encodeErr;
  }

  if (!blob || blob.size < 32) {
    throw new Error("Export produced an empty file. Try PNG at Original size.");
  }

  // Re-decode to verify bitmap dimensions where createImageBitmap exists.
  if (typeof createImageBitmap === "function") {
    try {
      const verify = await createImageBitmap(blob);
      const vw = verify.width;
      const vh = verify.height;
      verify.close();
      if (vw !== targetW || vh !== targetH) {
        throw new Error(
          `Encoded file is ${vw}×${vh}, expected ${targetW}×${targetH}.`
        );
      }
    } catch (err) {
      if (err instanceof Error && /expected/.test(err.message)) throw err;
      /* some browsers reject image/webp verify — continue */
    }
  }

  options.onProgress?.("Download ready");
  logExportDiag({
    phase: "encoded",
    mime: blob.type,
    blobBytes: blob.size,
    width: targetW,
    height: targetH,
  });
  const dataUrl = URL.createObjectURL(blob);
  const ext = EXPORT_FORMATS.find((f) => f.id === format)?.ext || "png";
  const filename = `fayframe-text-behind-${targetW}x${targetH}.${ext}`;
  return {
    dataUrl,
    filename,
    bytes: blob.size,
    width: targetW,
    height: targetH,
    revision: snapshot.revision,
    textFingerprint,
  };
}

export function downloadExport(dataUrl: string, filename: string) {
  triggerDownload(dataUrl, filename);
}
