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
import {
  formatFreeDownloadsLeft,
  newExportIdempotencyKey,
  type DownloadQuotaState,
} from "@/lib/billing/download-quota";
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
  quota?: DownloadQuotaState | null;
  quotaLoading?: boolean;
  /** Server-side consume after a validated export Blob is ready. */
  consumeDownload?: (
    toolName: string,
    idempotencyKey: string
  ) => Promise<{
    ok: boolean;
    status: number;
    quota: DownloadQuotaState | null;
    code: string;
    message: string;
  }>;
  onQuotaExhausted?: (mode: "after_third" | "exhausted") => void;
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
  quota,
  quotaLoading,
  consumeDownload,
  onQuotaExhausted,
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

  const quotaLabel = formatFreeDownloadsLeft(
    quota
      ? { ...quota, isPro: isPro || quota.isPro }
      : { ok: false, isPro, downloadsRemaining: 0, exhausted: false },
    { loading: quotaLoading, error: quota ? !quota.ok : false }
  );

  const runExport = async () => {
    if (busy) return;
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

      if (
        !isPro &&
        quota &&
        quota.ok &&
        !quota.isPro &&
        quota.exhausted
      ) {
        onOpenChange(false);
        onQuotaExhausted?.("exhausted");
        return;
      }

      const snapshot = captureCompositionSnapshot({
        backgroundSrc,
        foregroundSrc,
        textSets,
        viewport,
      });

      setProgress("Rendering composition…");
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

      if (
        result.textFingerprint !==
        snapshot.textSets.map((t) => `${t.id}:${t.text}`).join("|")
      ) {
        throw new Error(
          "Export used a different text layer than the editor. Close Export and try again."
        );
      }

      // Authoritative consume only after a validated Blob exists.
      if (consumeDownload && !isPro) {
        setProgress("Confirming download allowance…");
        const idempotencyKey = newExportIdempotencyKey();
        const consumed = await consumeDownload(
          "text_behind_image",
          idempotencyKey
        );
        if (!consumed.ok) {
          if (
            consumed.code === "quota_exhausted" ||
            consumed.status === 402
          ) {
            onOpenChange(false);
            onQuotaExhausted?.("exhausted");
            return;
          }
          throw new Error(
            consumed.message ||
              "Could not verify download allowance. Try again in a moment."
          );
        }
        setBytes(result.bytes);
        setProgress(`Downloading ${result.width}×${result.height}…`);
        downloadExport(result.dataUrl, result.filename);
        onPrefsChange?.({ sizeId, format });
        setProgress("Done");
        track(AnalyticsEvents.export_completed, {
          tool_name: "text_behind_image",
          export_format: exportFormat,
          export_preset: exportPreset,
        });
        if (consumed.quota?.exhausted) {
          onOpenChange(false);
          onQuotaExhausted?.("after_third");
        }
        return;
      }

      setBytes(result.bytes);
      setProgress(`Downloading ${result.width}×${result.height}…`);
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

        <p
          className="text-xs text-muted-foreground"
          data-testid="export-quota-label"
        >
          {quotaLabel}
        </p>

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
                <option key={f.id} value={f.id}>
                  {f.label}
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
            disabled={busy}
          >
            Cancel
          </Button>
          <Button
            className="min-h-12"
            onClick={() => void runExport()}
            disabled={busy || !backgroundSrc}
          >
            {busy ? "Exporting…" : "Download"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
