"use client";

import { useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  EXPORT_FORMATS,
  EXPORT_SIZES,
  downloadExport,
  exportTextBehind,
  formatBytes,
  type ExportFormat,
  type ExportSize,
} from "@/lib/editor/export";
import { captureCompositionSnapshot } from "@/lib/editor/compose";
import type { ImageViewport, TextSet } from "@/lib/editor/types";
import { maxFreeExportEdge } from "@/lib/billing/features";
import { track } from "@/lib/analytics/track";
import { AnalyticsEvents } from "@/lib/analytics/events";

interface ExportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Prefer a getter so the live canvas ref is read at click time. */
  getCanvas?: () => HTMLCanvasElement | null;
  canvas?: HTMLCanvasElement | null;
  backgroundSrc: string | null;
  foregroundSrc: string | null;
  textSets: TextSet[];
  viewport: ImageViewport;
  isPro: boolean;
  initialSizeId: string;
  initialFormat: ExportFormat;
  onPrefsChange?: (prefs: { sizeId?: string; format?: string }) => void;
}

export default function ExportModal({
  open,
  onOpenChange,
  getCanvas,
  canvas,
  backgroundSrc,
  foregroundSrc,
  textSets,
  viewport,
  isPro,
  initialSizeId,
  initialFormat,
  onPrefsChange,
}: ExportModalProps) {
  const [sizeId, setSizeId] = useState(initialSizeId);
  const [format, setFormat] = useState<ExportFormat>(initialFormat);
  const [quality, setQuality] = useState(0.92);
  const [customW, setCustomW] = useState(1080);
  const [customH, setCustomH] = useState(1080);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [bytes, setBytes] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const size = useMemo(
    () => EXPORT_SIZES.find((s) => s.id === sizeId) || EXPORT_SIZES[4],
    [sizeId]
  );

  const runExport = async () => {
    const liveCanvas = getCanvas?.() ?? canvas ?? null;
    setError("");
    setBusy(true);
    setBytes(null);
    const exportFormat =
      format === "application/pdf"
        ? "pdf"
        : format.includes("webp")
          ? "webp"
          : format.includes("jpeg")
            ? "jpeg"
            : "png";
    const exportPreset =
      size.id === "original"
        ? "original"
        : size.id === "instagram-square" || size.id === "square"
          ? "square"
          : size.id.includes("portrait") || size.id.includes("story")
            ? "portrait"
            : size.id.includes("landscape") || size.id.includes("wide")
              ? "landscape"
              : "custom";
    track(AnalyticsEvents.export_started, {
      tool_name: "text_behind_image",
      export_format: exportFormat,
      export_preset: exportPreset,
    });
    try {
      if (!liveCanvas) {
        throw new Error(
          "Export canvas is not ready. Close this dialog and try Download again."
        );
      }
      if (!backgroundSrc) {
        throw new Error("No photo loaded. Upload an image, then export.");
      }
      if (format === "application/pdf" && !isPro) {
        throw new Error("PDF export requires Pro");
      }
      const edge =
        size.id === "custom"
          ? Math.max(customW, customH)
          : Math.max(size.width || 0, size.height || 0);
      if (!isPro && edge > maxFreeExportEdge() && size.id !== "original") {
        throw new Error(
          `Free plan exports are limited to ${maxFreeExportEdge()}px on the long edge. Upgrade for HD.`
        );
      }

      // Freeze the live editor state at click — never export a stale closure.
      const snapshot = captureCompositionSnapshot({
        backgroundSrc,
        foregroundSrc,
        textSets,
        viewport,
      });
      const expectedText = snapshot.textSets.map((t) => t.text).join("\n");

      const result = await exportTextBehind({
        canvas: liveCanvas,
        backgroundSrc,
        foregroundSrc,
        textSets,
        size: size as ExportSize,
        format,
        quality,
        viewport,
        customWidth: customW,
        customHeight: customH,
        snapshot,
        fitMode: "contain",
        onProgress: setProgress,
      });

      if (result.textFingerprint !== snapshot.textSets.map((t) => `${t.id}:${t.text}`).join("|")) {
        throw new Error(
          "Export used a different text layer than the editor. Close Export and try again."
        );
      }
      void expectedText;

      setBytes(result.bytes);
      setProgress(
        `Downloading ${result.width}×${result.height}…`
      );
      downloadExport(result.dataUrl, result.filename);
      onPrefsChange?.({ sizeId, format });
      setProgress("Done");
      track(AnalyticsEvents.export_completed, {
        tool_name: "text_behind_image",
        export_format: exportFormat,
        export_preset: exportPreset,
      });
    } catch (e) {
      track(AnalyticsEvents.export_failed, {
        tool_name: "text_behind_image",
        export_format: exportFormat,
        export_preset: exportPreset,
      });
      const message =
        e instanceof Error && e.message
          ? e.message
          : "Export failed. Try PNG at Original size, then retry.";
      setError(message);
      setProgress("");
      if (process.env.NODE_ENV !== "production") {
        console.error("[fayframe export]", e);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[min(92dvh,720px)] max-w-lg overflow-y-auto border-border p-5 sm:p-6 max-md:left-0 max-md:right-0 max-md:top-auto max-md:bottom-0 max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-t-2xl max-md:rounded-b-none max-md:pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <DialogHeader>
          <DialogTitle>Export design</DialogTitle>
          <DialogDescription>
            Renders at full composition resolution — not a screenshot of the
            preview.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          <label className="grid gap-1.5 text-sm">
            <span className="text-muted-foreground">Size</span>
            <select
              className="min-h-11 rounded-md border border-border bg-background px-3 py-2"
              value={sizeId}
              onChange={(e) => setSizeId(e.target.value)}
            >
              {EXPORT_SIZES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                  {s.category === "print" && !isPro ? " (Pro)" : ""}
                </option>
              ))}
            </select>
          </label>

          {sizeId === "custom" && (
            <div className="grid grid-cols-2 gap-2">
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Width</span>
                <input
                  type="number"
                  min={64}
                  max={8192}
                  className="rounded-md border border-border bg-background px-2 py-2"
                  value={customW}
                  onChange={(e) => setCustomW(Number(e.target.value))}
                />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Height</span>
                <input
                  type="number"
                  min={64}
                  max={8192}
                  className="rounded-md border border-border bg-background px-2 py-2"
                  value={customH}
                  onChange={(e) => setCustomH(Number(e.target.value))}
                />
              </label>
            </div>
          )}

          <label className="grid gap-1.5 text-sm">
            <span className="text-muted-foreground">Format</span>
            <select
              className="min-h-11 rounded-md border border-border bg-background px-3 py-2"
              value={format}
              onChange={(e) => setFormat(e.target.value as ExportFormat)}
            >
              {EXPORT_FORMATS.map((f) => (
                <option key={f.id} value={f.id} disabled={f.pro && !isPro}>
                  {f.label}
                  {f.pro && !isPro ? " (Pro)" : ""}
                </option>
              ))}
            </select>
          </label>

          {(format === "image/jpeg" ||
            format === "image/webp" ||
            format === "application/pdf") && (
            <label className="grid gap-1 text-sm">
              <span className="text-muted-foreground">
                Quality {Math.round(quality * 100)}%
              </span>
              <input
                type="range"
                className="ff-touch-range"
                min={0.6}
                max={0.98}
                step={0.01}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
              />
            </label>
          )}

          {progress && (
            <p className="text-sm text-muted-foreground">{progress}</p>
          )}
          {bytes != null && (
            <p className="text-sm text-muted-foreground">
              Approx. file size: {formatBytes(bytes)}
            </p>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            variant="outline"
            className="min-h-12"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            className="min-h-12"
            onClick={runExport}
            disabled={busy || !backgroundSrc}
          >
            {busy ? "Exporting…" : "Download"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
