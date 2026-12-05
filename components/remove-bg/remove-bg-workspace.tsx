"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import {
  Download,
  Eraser,
  ImageIcon,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import BottomSheet from "@/components/ui/bottom-sheet";
import ToolSwitcher from "@/components/site/tool-switcher";
import BrandLogo from "@/components/site/brand-logo";
import MaskEditor from "@/components/studio/mask-editor";
import PhotoSourceSheet from "@/components/studio/photo-source-sheet";
import {
  CUTOUT_EXPORT_SIZES,
  exportCutout,
  formatBytes,
  type CutoutExportFormat,
} from "@/lib/editor/cutout-export";
import {
  revokeObjectUrl,
  segmentSubject,
  validateImageFile,
} from "@/lib/editor/segmentation";
import {
  createManagedObjectUrl,
  registerDecodedImage,
} from "@/lib/editor/image-source";
import {
  formatProgressLine,
  mapSegmentationProgress,
  progressComplete,
  type ProgressView,
} from "@/lib/editor/segmentation-progress";
import {
  REMOVE_BG_SAMPLES,
  fetchSampleAsFile,
  type SampleImage,
} from "@/lib/editor/samples";
import { cn } from "@/lib/utils";
import { track } from "@/lib/analytics/track";
import {
  AnalyticsEvents,
  fileTypeCategory,
  imageSizeBucket,
} from "@/lib/analytics/events";
import {
  formatFreeDownloadsLeft,
  newExportIdempotencyKey,
} from "@/lib/billing/download-quota";
import { useDownloadQuota } from "@/hooks/useDownloadQuota";
import DownloadUpsellModal from "@/components/studio/download-upsell-modal";

type PreviewBg = "checker" | "white" | "black" | "custom";
type MobileTab = "refine" | "background" | "adjust" | "export";

const TABS: { id: MobileTab; label: string; icon: React.ReactNode }[] = [
  { id: "refine", label: "Refine", icon: <Eraser className="h-5 w-5" /> },
  {
    id: "background",
    label: "Background",
    icon: <ImageIcon className="h-5 w-5" />,
  },
  {
    id: "adjust",
    label: "Adjust",
    icon: <SlidersHorizontal className="h-5 w-5" />,
  },
  { id: "export", label: "Export", icon: <Download className="h-5 w-5" /> },
];

export default function RemoveBgWorkspace({
  isPro = false,
}: {
  /** Reserved for future Pro-only remove-bg tools; basic refine is free. */
  isPro?: boolean;
}) {
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [cutoutUrl, setCutoutUrl] = useState<string | null>(null);
  const [refinedUrl, setRefinedUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [progressView, setProgressView] = useState<ProgressView | null>(null);
  const [error, setError] = useState("");
  const [showBefore, setShowBefore] = useState(false);
  const [previewBg, setPreviewBg] = useState<PreviewBg>("checker");
  const [customBg, setCustomBg] = useState("#7d8472");
  const [zoom, setZoom] = useState(1);
  const [maskOpen, setMaskOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab | null>(null);
  const [format, setFormat] = useState<CutoutExportFormat>("image/png");
  const [sizeId, setSizeId] = useState("original");
  const [jpegBg, setJpegBg] = useState("#ffffff");
  const [quality, setQuality] = useState(0.92);
  const [exportProgress, setExportProgress] = useState("");
  const [exportBytes, setExportBytes] = useState<number | null>(null);
  const [upsellOpen, setUpsellOpen] = useState(false);
  const [upsellMode, setUpsellMode] = useState<"after_third" | "exhausted">(
    "exhausted"
  );
  const [exportBusy, setExportBusy] = useState(false);
  const {
    quota: downloadQuota,
    loading: downloadQuotaLoading,
    error: downloadQuotaError,
    consumeDownload,
    refresh: refreshDownloadQuota,
  } = useDownloadQuota();
  const abortRef = useRef<AbortController | null>(null);
  const opIdRef = useRef(0);
  const progressViewRef = useRef<ProgressView | null>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [portalReady, setPortalReady] = useState(false);

  const openImagePicker = () => {
    // Prefer the explicit chooser on any touch / narrow viewport so Android
    // never jumps straight to the camera via a capture= input.
    const narrowOrTouch =
      typeof window !== "undefined" &&
      (window.matchMedia("(max-width: 900px)").matches ||
        window.matchMedia("(pointer: coarse)").matches ||
        "ontouchstart" in window);
    if (narrowOrTouch) {
      setPhotoSheetOpen(true);
      return;
    }
    galleryInputRef.current?.click();
  };

  const activeCutout = refinedUrl || cutoutUrl;

  useEffect(() => {
    setPortalReady(true);
    track(AnalyticsEvents.remove_bg_open, { tool_name: "remove_background" });
  }, []);

  // Track live blob URLs in refs so we can revoke safely on unmount
  // without the old [url] effect that revoked still-displayed originals.
  const urlsRef = useRef({
    original: null as string | null,
    cutout: null as string | null,
    refined: null as string | null,
  });
  urlsRef.current.original = originalUrl;
  urlsRef.current.cutout = cutoutUrl;
  urlsRef.current.refined = refinedUrl;

  useEffect(() => {
    const urls = urlsRef.current;
    return () => {
      revokeObjectUrl(urls.original);
      revokeObjectUrl(urls.cutout);
      revokeObjectUrl(urls.refined);
    };
  }, []);

  // Lock page scroll while the studio shell is open so the preview cannot
  // push marketing chrome off-screen / fill the viewport alone.
  useEffect(() => {
    if (!originalUrl) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [originalUrl]);

  const applyProgress = useCallback((next: ProgressView) => {
    progressViewRef.current = next;
    setProgressView(next);
    setProgress(formatProgressLine(next));
  }, []);

  const resetAll = () => {
    abortRef.current?.abort();
    opIdRef.current += 1;
    revokeObjectUrl(originalUrl);
    revokeObjectUrl(cutoutUrl);
    revokeObjectUrl(refinedUrl);
    setOriginalUrl(null);
    setCutoutUrl(null);
    setRefinedUrl(null);
    setError("");
    setProgress("");
    setProgressView(null);
    progressViewRef.current = null;
    setBusy(false);
    setMobileTab(null);
  };

  const runSegment = useCallback(
    async (sourceUrl: string) => {
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      const opId = ++opIdRef.current;
      setBusy(true);
      setError("");
      applyProgress(
        mapSegmentationProgress(null, { previous: null })
      );
      track(AnalyticsEvents.background_removal_started, {
        tool_name: "remove_background",
      });
      try {
        const blob = await segmentSubject({
          // Registry-backed blob URLs rehydrate without a second network/decode race.
          source: sourceUrl,
          signal: ac.signal,
          onProgress: (p) => {
            if (opId !== opIdRef.current) return;
            applyProgress(
              mapSegmentationProgress(p, {
                previous: progressViewRef.current,
              })
            );
          },
        });
        if (opId !== opIdRef.current) return;
        applyProgress({
          stage: "compose",
          label: "Compositing preview",
          detail: "Preparing your cutout…",
          percent: Math.max(progressViewRef.current?.percent ?? 90, 92),
          indeterminate: false,
        });
        const url = createManagedObjectUrl(blob);
        if (opId !== opIdRef.current) {
          revokeObjectUrl(url);
          return;
        }
        setCutoutUrl((prev) => {
          revokeObjectUrl(prev);
          return url;
        });
        setRefinedUrl((prev) => {
          revokeObjectUrl(prev);
          return null;
        });
        applyProgress(progressComplete());
        track(AnalyticsEvents.background_removal_completed, {
          tool_name: "remove_background",
        });
      } catch (e) {
        if (opId !== opIdRef.current) return;
        if (e instanceof DOMException && e.name === "AbortError") {
          setProgress("Cancelled");
          setProgressView(null);
          progressViewRef.current = null;
        } else {
          track(AnalyticsEvents.background_removal_failed, {
            tool_name: "remove_background",
          });
          setError(
            e instanceof Error
              ? e.message
              : "Segmentation failed. Try a smaller image or another photo."
          );
          setProgress("");
          setProgressView(null);
          progressViewRef.current = null;
        }
      } finally {
        if (opId === opIdRef.current) setBusy(false);
      }
    },
    [applyProgress]
  );

  const onFile = async (
    file: File | undefined,
    fileSource: "gallery" | "camera" | "drag_drop" | "sample" | "unknown" = "unknown"
  ) => {
    if (!file) return;
    track(AnalyticsEvents.image_upload_started, {
      tool_name: "remove_background",
      file_source: fileSource,
    });
    const invalid = validateImageFile(file);
    if (invalid) {
      track(AnalyticsEvents.image_upload_failed, {
        tool_name: "remove_background",
        file_source: fileSource,
        file_type: fileTypeCategory(file.type || file.name),
      });
      setError(invalid);
      return;
    }
    track(AnalyticsEvents.image_upload_completed, {
      tool_name: "remove_background",
      file_source: fileSource,
      file_type: fileTypeCategory(file.type || file.name),
      image_size_bucket: imageSizeBucket(file.size),
    });
    resetAll();
    const url = createManagedObjectUrl(file);
    setOriginalUrl(url);
    await runSegment(url);
  };

  const onSample = async (sample: SampleImage) => {
    try {
      // Prefer bundled demo cutout when present (no model download); still local-only.
      if (sample.cutoutSrc) {
        track(AnalyticsEvents.image_upload_started, {
          tool_name: "remove_background",
          file_source: "sample",
        });
        resetAll();
        const [srcFile, cutRes] = await Promise.all([
          fetchSampleAsFile(sample),
          fetch(sample.cutoutSrc),
        ]);
        if (!cutRes.ok) throw new Error("Sample cutout failed to load");
        const cutBlob = await cutRes.blob();
        const url = createManagedObjectUrl(srcFile);
        const cutUrl = createManagedObjectUrl(cutBlob);
        setOriginalUrl(url);
        setCutoutUrl(cutUrl);
        setProgress("Done");
        track(AnalyticsEvents.image_upload_completed, {
          tool_name: "remove_background",
          file_source: "sample",
          file_type: fileTypeCategory(srcFile.type || srcFile.name),
          image_size_bucket: imageSizeBucket(srcFile.size),
        });
        return;
      }
      const file = await fetchSampleAsFile(sample);
      await onFile(file, "sample");
    } catch (e) {
      track(AnalyticsEvents.image_upload_failed, {
        tool_name: "remove_background",
        file_source: "sample",
      });
      setError(e instanceof Error ? e.message : "Sample failed to load");
    }
  };

  const download = async () => {
    if (!activeCutout || exportBusy) return;
    if (!isPro && downloadQuota.ok && downloadQuota.exhausted) {
      setUpsellMode("exhausted");
      setUpsellOpen(true);
      return;
    }
    setExportBusy(true);
    setExportProgress("Preparing…");
    setExportBytes(null);
    const exportFormat = format.includes("webp")
      ? "webp"
      : format.includes("jpeg")
        ? "jpeg"
        : "png";
    track(AnalyticsEvents.export_started, {
      tool_name: "remove_background",
      export_format: exportFormat,
    });
    try {
      const size =
        CUTOUT_EXPORT_SIZES.find((s) => s.id === sizeId) ||
        CUTOUT_EXPORT_SIZES[0];
      const result = await exportCutout({
        cutoutSrc: activeCutout,
        format,
        size,
        quality,
        jpegBackground: jpegBg,
        onProgress: setExportProgress,
      });

      if (!isPro) {
        setExportProgress("Confirming download allowance…");
        const consumed = await consumeDownload(
          "remove_background",
          newExportIdempotencyKey()
        );
        if (!consumed.ok) {
          if (consumed.code === "quota_exhausted" || consumed.status === 402) {
            setUpsellMode("exhausted");
            setUpsellOpen(true);
            setExportProgress("");
            return;
          }
          throw new Error(
            consumed.message ||
              "Could not verify download allowance. Try again in a moment."
          );
        }
        setExportBytes(result.bytes);
        const a = document.createElement("a");
        a.href = result.dataUrl;
        a.download = result.filename;
        a.click();
        setExportProgress("Downloaded");
        track(AnalyticsEvents.export_completed, {
          tool_name: "remove_background",
          export_format: exportFormat,
        });
        if (consumed.quota?.exhausted) {
          setUpsellMode("after_third");
          setUpsellOpen(true);
          void refreshDownloadQuota();
        }
        return;
      }

      setExportBytes(result.bytes);
      const a = document.createElement("a");
      a.href = result.dataUrl;
      a.download = result.filename;
      a.click();
      setExportProgress("Downloaded");
      track(AnalyticsEvents.export_completed, {
        tool_name: "remove_background",
        export_format: exportFormat,
      });
    } catch (e) {
      track(AnalyticsEvents.export_failed, {
        tool_name: "remove_background",
        export_format: exportFormat,
      });
      setExportProgress(e instanceof Error ? e.message : "Export failed");
    } finally {
      setExportBusy(false);
    }
  };

  const previewStyle: React.CSSProperties =
    previewBg === "checker"
      ? {
          backgroundImage:
            "linear-gradient(45deg,#ccc 25%,transparent 25%),linear-gradient(-45deg,#ccc 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#ccc 75%),linear-gradient(-45deg,transparent 75%,#ccc 75%)",
          backgroundSize: "16px 16px",
          backgroundPosition: "0 0,0 8px,8px -8px,-8px 0",
          backgroundColor: "#fff",
        }
      : {
          background:
            previewBg === "custom"
              ? customBg
              : previewBg === "white"
                ? "#fff"
                : "#000",
        };

  const openRefine = () => {
    // Basic erase/restore + edge tools are free for Remove Background.
    track(AnalyticsEvents.mask_refinement_opened, {
      tool_name: "remove_background",
    });
    setMaskOpen(true);
  };

  const exportPanel = (
    <div className="space-y-3">
      <label className="grid gap-1.5 text-sm">
        <span className="text-muted-foreground">Format</span>
        <select
          className="min-h-11 rounded-md border border-border bg-background px-3"
          value={format}
          onChange={(e) => setFormat(e.target.value as CutoutExportFormat)}
        >
          <option value="image/png">PNG (keeps transparency)</option>
          <option value="image/webp">WebP (keeps transparency)</option>
          <option value="image/jpeg">JPEG (solid background)</option>
        </select>
      </label>
      {(format === "image/png" || format === "image/webp") && (
        <p className="text-xs text-muted-foreground">
          Transparent pixels stay see-through — use PNG or WebP for overlays.
        </p>
      )}
      {format === "image/jpeg" && (
        <label className="grid gap-1.5 text-sm">
          <span className="text-muted-foreground">JPEG background</span>
          <input
            type="color"
            className="h-11 w-full cursor-pointer rounded-md border border-border"
            value={jpegBg}
            onChange={(e) => setJpegBg(e.target.value)}
          />
        </label>
      )}
      <label className="grid gap-1.5 text-sm">
        <span className="text-muted-foreground">Output size</span>
        <select
          className="min-h-11 rounded-md border border-border bg-background px-3"
          value={sizeId}
          onChange={(e) => setSizeId(e.target.value)}
        >
          {CUTOUT_EXPORT_SIZES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      {(format === "image/jpeg" || format === "image/webp") && (
        <label className="grid gap-2 text-sm">
          <span className="flex justify-between text-muted-foreground">
            Quality
            <span className="text-foreground">{Math.round(quality * 100)}%</span>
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
      {exportProgress && (
        <p className="text-sm text-muted-foreground">{exportProgress}</p>
      )}
      {exportBytes != null && (
        <p className="text-sm text-muted-foreground">
          Approx. {formatBytes(exportBytes)}
        </p>
      )}
      <Button
        className="min-h-12 w-full"
        onClick={() => void download()}
        disabled={!activeCutout || exportBusy}
      >
        {exportBusy ? "Exporting…" : "Download"}
      </Button>
    </div>
  );

  return (
    <div className="space-y-5">
      {!isPro && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface-sage px-4 py-3">
          <p
            className="text-sm text-forest"
            data-testid="free-quota-label-remove-bg"
          >
            {formatFreeDownloadsLeft(
              { ...downloadQuota, isPro },
              {
                loading: downloadQuotaLoading,
                error: downloadQuotaError,
              }
            )}
            {" · Full editor access · Shared with Text Behind Image"}
          </p>
          <Button asChild variant="outline" className="min-h-11 rounded-full">
            <Link href="/pricing">Get Pro</Link>
          </Button>
        </div>
      )}

      {!originalUrl && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ToolSwitcher />
        </div>
      )}

      <input
        ref={galleryInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          void onFile(e.target.files?.[0], "gallery");
          e.target.value = "";
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void onFile(e.target.files?.[0], "camera");
          e.target.value = "";
        }}
      />

      <PhotoSourceSheet
        open={photoSheetOpen}
        onClose={() => setPhotoSheetOpen(false)}
        onPickGallery={() => galleryInputRef.current?.click()}
        onTakePhoto={() => cameraInputRef.current?.click()}
      />

      {!originalUrl && (
        <div className="space-y-4">
          <button
            type="button"
            className="ff-dropzone w-full"
            onClick={openImagePicker}
          >
            <Sparkles className="h-6 w-6 text-forest" />
            <p className="ff-display text-2xl">Drop a photo here</p>
            <p className="max-w-md text-sm text-muted-foreground">
              JPG, PNG, or WEBP up to 25&nbsp;MB. Subject detection runs in your
              browser — we do not upload your photo for segmentation.
            </p>
            <span className="inline-flex min-h-12 items-center rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground">
              Choose image
            </span>
          </button>

          {REMOVE_BG_SAMPLES.length > 0 && (
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Or try a sample
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {REMOVE_BG_SAMPLES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    disabled={busy}
                    onClick={() => onSample(sample)}
                    className="overflow-hidden rounded-xl border border-border bg-surface text-left transition hover:border-sage disabled:opacity-60"
                  >
                    <div className="relative aspect-[4/5] overflow-hidden bg-surface-warm">
                      <Image
                        src={sample.src}
                        alt={sample.description}
                        fill
                        className="object-cover"
                        sizes="(max-width: 640px) 90vw, 220px"
                      />
                    </div>
                    <div className="p-2.5">
                      <p className="text-sm font-medium">{sample.label}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {sample.credit}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {originalUrl &&
        portalReady &&
        createPortal(
        <div
          className="fixed inset-0 z-[100] flex flex-col bg-background"
          role="dialog"
          aria-modal="true"
          aria-label="Remove background editor"
        >
          <header className="ff-editor-header shrink-0 border-b border-border px-3 py-2.5 sm:px-5">
            {/* Desktop: single row */}
            <div className="hidden items-center gap-3 md:flex">
              <Link href="/" className="ff-brand shrink-0 text-base">
                <BrandLogo variant="auto" size="sm" />
              </Link>
              <ToolSwitcher className="min-w-0" />
              <div className="ml-auto">
                <Button
                  variant="outline"
                  className="min-h-11 shrink-0"
                  onClick={() => {
                    resetAll();
                    window.setTimeout(openImagePicker, 0);
                  }}
                >
                  New image
                </Button>
              </div>
            </div>
            {/* Mobile: logo + New image, then full-width segmented control */}
            <div className="flex flex-col gap-2.5 md:hidden">
              <div className="flex items-center justify-between gap-3">
                <Link href="/" className="ff-brand shrink-0 text-base">
                  <BrandLogo variant="auto" size="sm" />
                </Link>
                <Button
                  variant="outline"
                  className="min-h-11 shrink-0 px-3"
                  onClick={() => {
                    resetAll();
                    window.setTimeout(openImagePicker, 0);
                  }}
                >
                  New image
                </Button>
              </div>
              <ToolSwitcher
                size="compact"
                fullWidth
                shortLabels
                className="w-full"
              />
            </div>
          </header>

          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            {/* Contained canvas — never escapes the shell */}
            <div className="relative flex min-h-0 min-w-0 flex-1 flex-col p-3 md:p-4">
              <div
                className="relative min-h-0 flex-1 overflow-hidden rounded-2xl border border-border"
                style={previewStyle}
              >
                <div className="absolute inset-0 overflow-auto">
                  <div
                    className="flex items-center justify-center p-3"
                    style={{
                      width: `${zoom * 100}%`,
                      height: `${zoom * 100}%`,
                      minWidth: "100%",
                      minHeight: "100%",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={
                        showBefore || !activeCutout ? originalUrl : activeCutout
                      }
                      alt={
                        showBefore
                          ? "Original upload"
                          : "Background removed cutout"
                      }
                      className="max-h-full max-w-full object-contain"
                      onLoad={(e) => {
                        const src =
                          showBefore || !activeCutout
                            ? originalUrl
                            : activeCutout;
                        if (src) registerDecodedImage(src, e.currentTarget);
                      }}
                    />
                  </div>
                </div>
                {busy && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center px-3 sm:inset-0 sm:items-center sm:bottom-auto">
                    <div className="pointer-events-auto w-full max-w-sm rounded-2xl border border-border bg-surface/95 p-3 shadow-lg backdrop-blur-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-forest">
                            {progressView?.label || "Processing photo"}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {progressView?.detail ||
                              progress ||
                              "Working on your image…"}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="pointer-events-auto min-h-9 shrink-0"
                          onClick={() => abortRef.current?.abort()}
                        >
                          Cancel
                        </Button>
                      </div>
                      <div
                        className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-border"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={
                          progressView && !progressView.indeterminate
                            ? progressView.percent
                            : undefined
                        }
                        aria-valuetext={formatProgressLine(
                          progressView ||
                            mapSegmentationProgress(null)
                        )}
                      >
                        <div
                          className={cn(
                            "h-full rounded-full bg-forest transition-[width] duration-500 ease-out",
                            progressView?.indeterminate &&
                              "ff-progress-indeterminate w-1/3"
                          )}
                          style={
                            progressView && !progressView.indeterminate
                              ? {
                                  width: `${Math.max(
                                    4,
                                    Math.min(100, progressView.percent)
                                  )}%`,
                                }
                              : undefined
                          }
                        />
                      </div>
                      {!progressView?.indeterminate && progressView && (
                        <p className="mt-1.5 text-[11px] tabular-nums text-muted-foreground">
                          {progressView.percent}%
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Desktop inspector */}
            <aside className="hidden min-h-0 w-full max-w-[min(100%,420px)] shrink-0 flex-col overflow-y-auto border-t border-border bg-surface md:flex md:border-l md:border-t-0">
              <div className="space-y-4 p-4">
                <div className="flex flex-wrap gap-2">
                  <Button
                    className="min-h-11"
                    variant={showBefore ? "default" : "outline"}
                    onClick={() => setShowBefore(!showBefore)}
                  >
                    {showBefore ? "Show result" : "Before / after"}
                  </Button>
                  <Button
                    className="min-h-11"
                    variant="outline"
                    disabled={busy}
                    onClick={() => runSegment(originalUrl)}
                  >
                    Reset to auto
                  </Button>
                  <Button
                    className="min-h-11"
                    variant="outline"
                    disabled={!cutoutUrl}
                    onClick={openRefine}
                  >
                    Refine edges
                  </Button>
                  {busy && (
                    <Button
                      className="min-h-11"
                      variant="ghost"
                      onClick={() => abortRef.current?.abort()}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
                {(busy || progress) && (
                  <p className="text-sm text-muted-foreground">{progress}</p>
                )}

                <label className="grid gap-1.5 text-sm">
                  <span className="text-muted-foreground">Preview background</span>
                  <select
                    className="min-h-11 rounded-md border border-border bg-background px-3"
                    value={previewBg}
                    onChange={(e) => {
                      const next = e.target.value as PreviewBg;
                      setPreviewBg(next);
                      track(AnalyticsEvents.background_changed, {
                        tool_name: "remove_background",
                        background_preset: next,
                      });
                    }}
                  >
                    <option value="checker">Checkerboard</option>
                    <option value="white">White</option>
                    <option value="black">Black</option>
                    <option value="custom">Custom colour</option>
                  </select>
                </label>
                {previewBg === "custom" && (
                  <input
                    type="color"
                    className="h-11 w-full rounded-md border border-border"
                    value={customBg}
                    onChange={(e) => setCustomBg(e.target.value)}
                  />
                )}

                <label className="grid gap-2 text-sm">
                  <span className="flex justify-between text-muted-foreground">
                    Zoom
                    <span>{zoom.toFixed(2)}</span>
                  </span>
                  <input
                    type="range"
                    className="ff-touch-range"
                    min={0.5}
                    max={3}
                    step={0.05}
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                  />
                </label>
                <Button
                  variant="outline"
                  className="min-h-11 w-full"
                  onClick={() => setZoom(1)}
                >
                  Reset view
                </Button>

                <div className="border-t border-border pt-4">
                  <h3 className="mb-3 text-sm font-semibold text-forest">Export</h3>
                  {exportPanel}
                </div>
              </div>
            </aside>

            {/* Mobile bottom tabs */}
            <nav
              className="shrink-0 border-t border-border bg-surface md:hidden"
              aria-label="Remove background tools"
            >
              <div className="flex items-stretch justify-around px-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1">
                {TABS.map((tab) => {
                  const active = mobileTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      className={cn(
                        "flex min-h-14 min-w-[3.25rem] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-medium",
                        active
                          ? "bg-surface-sage text-forest"
                          : "text-sage-dark"
                      )}
                      onClick={() =>
                        setMobileTab((cur) => (cur === tab.id ? null : tab.id))
                      }
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </nav>
          </div>

          <BottomSheet
            open={mobileTab !== null}
            onClose={() => setMobileTab(null)}
            title={TABS.find((t) => t.id === mobileTab)?.label || "Tools"}
            tall={mobileTab === "export"}
            footer={
              <Button
                className="min-h-12 w-full"
                onClick={() => setMobileTab(null)}
              >
                Done
              </Button>
            }
          >
            {mobileTab === "refine" && (
              <div className="space-y-3">
                <Button
                  className="min-h-12 w-full"
                  variant="outline"
                  disabled={!cutoutUrl}
                  onClick={() => {
                    setMobileTab(null);
                    openRefine();
                  }}
                >
                  Open brush refine
                </Button>
                <Button
                  className="min-h-12 w-full"
                  variant="secondary"
                  disabled={busy || !originalUrl}
                  onClick={() => runSegment(originalUrl)}
                >
                  Reset to automatic selection
                </Button>
                <Button
                  className="min-h-12 w-full"
                  variant={showBefore ? "default" : "outline"}
                  onClick={() => setShowBefore(!showBefore)}
                >
                  {showBefore ? "Show result" : "Before / after"}
                </Button>
                {(busy || progress) && (
                  <p className="text-sm text-muted-foreground">{progress}</p>
                )}
                <p className="text-sm text-muted-foreground">
                  Erase and restore brushes, size, and softness open in the full
                  mask editor.
                </p>
              </div>
            )}
            {mobileTab === "background" && (
              <div className="space-y-3">
                {(
                  [
                    ["checker", "Transparent checkerboard"],
                    ["white", "White"],
                    ["black", "Black"],
                    ["custom", "Custom colour"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={cn(
                      "flex min-h-12 w-full items-center rounded-xl border px-4 text-left text-sm font-medium",
                      previewBg === id
                        ? "border-forest bg-surface-sage text-forest"
                        : "border-border"
                    )}
                    onClick={() => {
                      setPreviewBg(id);
                      track(AnalyticsEvents.background_changed, {
                        tool_name: "remove_background",
                        background_preset: id,
                      });
                    }}
                  >
                    {label}
                  </button>
                ))}
                {previewBg === "custom" && (
                  <input
                    type="color"
                    className="h-12 w-full rounded-md border border-border"
                    value={customBg}
                    onChange={(e) => setCustomBg(e.target.value)}
                  />
                )}
              </div>
            )}
            {mobileTab === "adjust" && (
              <div className="space-y-4">
                <label className="grid gap-2 text-sm">
                  <span className="flex justify-between text-muted-foreground">
                    Zoom
                    <span>{zoom.toFixed(2)}</span>
                  </span>
                  <input
                    type="range"
                    className="ff-touch-range"
                    min={0.5}
                    max={3}
                    step={0.05}
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                  />
                </label>
                <Button
                  className="min-h-12 w-full"
                  variant="outline"
                  onClick={() => setZoom(1)}
                >
                  Reset view
                </Button>
              </div>
            )}
            {mobileTab === "export" && exportPanel}
          </BottomSheet>

          {maskOpen && cutoutUrl && (
            <MaskEditor
              originalCutoutUrl={cutoutUrl}
              workingCutoutUrl={refinedUrl}
              onClose={() => setMaskOpen(false)}
              onApply={(dataUrl) => {
                track(AnalyticsEvents.mask_refinement_completed, {
                  tool_name: "remove_background",
                });
                void (async () => {
                  try {
                    const res = await fetch(dataUrl);
                    const blob = await res.blob();
                    const url = createManagedObjectUrl(blob);
                    setRefinedUrl((prev) => {
                      revokeObjectUrl(prev);
                      return url;
                    });
                  } catch {
                    setRefinedUrl(dataUrl);
                  }
                  setMaskOpen(false);
                })();
              }}
            />
          )}
        </div>,
          document.body
        )}

      <DownloadUpsellModal
        open={upsellOpen}
        onOpenChange={setUpsellOpen}
        mode={upsellMode}
        onUpgrade={() => {
          setUpsellOpen(false);
          window.location.href = "/pricing";
        }}
      />
    </div>
  );
}
