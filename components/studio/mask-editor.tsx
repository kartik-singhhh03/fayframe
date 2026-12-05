"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  clientToImagePixel,
  defaultBrushSize,
  getCanvasDisplayFitFromElement,
  interpolateStrokePoints,
} from "@/lib/editor/mask-coords";
import {
  BRUSH_SIZE_PRESETS,
  DEFAULT_HARDNESS,
  cursorRingRadii,
  stampBrush,
  type BrushMode,
} from "@/lib/editor/mask-brush";
import {
  EDGE_PRESETS,
  applyEdgePreset,
  bufferToImageData,
  contractMask,
  decontaminateEdgeColour,
  expandMask,
  featherMaskEdges,
  imageDataToBuffer,
  invertMask,
  smoothMaskEdges,
  type EdgePresetId,
} from "@/lib/editor/mask-edges";

interface MaskEditorProps {
  originalCutoutUrl: string;
  workingCutoutUrl: string | null;
  onApply: (dataUrl: string) => void;
  onClose: () => void;
}

type PreviewBg =
  | "checker"
  | "white"
  | "black"
  | "light"
  | "dark"
  | "custom";

const PREVIEW_BG: Record<Exclude<PreviewBg, "checker" | "custom">, string> = {
  white: "#ffffff",
  black: "#000000",
  light: "#d4d4d4",
  dark: "#3f3f46",
};

/**
 * Local alpha brush editor — erase/restore against the base IMG.LY cutout.
 * Does not call any paid segmentation API or re-run subject detection.
 */
export default function MaskEditor({
  originalCutoutUrl,
  workingCutoutUrl,
  onApply,
  onClose,
}: MaskEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<HTMLImageElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const dirtyRef = useRef(false);
  const panModeRef = useRef(false);
  const brushRef = useRef(40);
  const hardnessRef = useRef(DEFAULT_HARDNESS);
  const modeRef = useRef<BrushMode>("erase");
  const cursorRafRef = useRef(0);
  const sizePreviewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const [mode, setMode] = useState<BrushMode>("erase");
  const [brush, setBrush] = useState(40);
  const [hardness, setHardness] = useState(DEFAULT_HARDNESS);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [ready, setReady] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [previewBg, setPreviewBg] = useState<PreviewBg>("checker");
  const [customBg, setCustomBg] = useState("#7d8472");
  const [showBefore, setShowBefore] = useState(false);
  const [cursor, setCursor] = useState<{
    x: number;
    y: number;
    outer: number;
    inner: number;
    visible: boolean;
  }>({ x: 0, y: 0, outer: 0, inner: 0, visible: false });
  const [edgeBusy, setEdgeBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [morphPx, setMorphPx] = useState(2);
  const [featherAmt, setFeatherAmt] = useState(2);
  const [smoothAmt, setSmoothAmt] = useState(1);

  const historyRef = useRef<ImageData[]>([]);
  const redoRef = useRef<ImageData[]>([]);

  brushRef.current = brush;
  hardnessRef.current = hardness;
  modeRef.current = mode;

  const markDirty = () => {
    dirtyRef.current = true;
    setDirty(true);
  };

  const snapshot = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { willReadFrequently: true });
    if (!canvas || !ctx) return null;
    return ctx.getImageData(0, 0, canvas.width, canvas.height);
  };

  const pushHistory = () => {
    const snap = snapshot();
    if (!snap) return;
    historyRef.current = [...historyRef.current.slice(-24), snap];
    redoRef.current = [];
    setCanUndo(true);
    setCanRedo(false);
  };

  const paintImagePoint = useCallback((x: number, y: number) => {
    const canvas = canvasRef.current;
    const base = baseRef.current;
    if (!canvas || !base) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    stampBrush(ctx, {
      x,
      y,
      radius: brushRef.current,
      hardness: hardnessRef.current,
      mode: modeRef.current,
      base,
      canvasW: canvas.width,
      canvasH: canvas.height,
    });
    markDirty();
  }, []);

  const updateCursorFromClient = useCallback(
    (clientX: number, clientY: number, forceVisible = true) => {
      const canvas = canvasRef.current;
      const viewport = viewportRef.current;
      if (!canvas || !viewport) return;
      if (cursorRafRef.current) cancelAnimationFrame(cursorRafRef.current);
      cursorRafRef.current = requestAnimationFrame(() => {
        const vRect = viewport.getBoundingClientRect();
        const mapped = clientToImagePixel(clientX, clientY, canvas);
        // fit.scale already includes CSS zoom via getBoundingClientRect.
        const rings = cursorRingRadii(
          brushRef.current,
          hardnessRef.current,
          mapped.fit.scale
        );
        setCursor({
          x: clientX - vRect.left,
          y: clientY - vRect.top,
          outer: rings.outer,
          inner: rings.inner,
          visible: forceVisible || mapped.inside,
        });
      });
    },
    []
  );

  const showCenteredBrushPreview = useCallback(() => {
    const canvas = canvasRef.current;
    const viewport = viewportRef.current;
    if (!canvas || !viewport) return;
    const vRect = viewport.getBoundingClientRect();
    const fit = getCanvasDisplayFitFromElement(canvas);
    const rings = cursorRingRadii(
      brushRef.current,
      hardnessRef.current,
      fit.scale
    );
    setCursor({
      x: vRect.width / 2,
      y: vRect.height / 2,
      outer: rings.outer,
      inner: rings.inner,
      visible: true,
    });
    if (sizePreviewTimerRef.current) clearTimeout(sizePreviewTimerRef.current);
    sizePreviewTimerRef.current = setTimeout(() => {
      if (!drawingRef.current) {
        setCursor((c) => ({ ...c, visible: false }));
      }
    }, 900);
  }, []);

  const setBrushSize = useCallback(
    (next: number) => {
      const clamped = Math.max(8, Math.min(160, Math.round(next)));
      brushRef.current = clamped;
      setBrush(clamped);
      showCenteredBrushPreview();
    },
    [showCenteredBrushPreview]
  );

  const setBrushHardness = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(100, next));
      hardnessRef.current = clamped;
      setHardness(clamped);
      showCenteredBrushPreview();
    },
    [showCenteredBrushPreview]
  );

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setReady(false);
      const src = workingCutoutUrl || originalCutoutUrl;
      const img = new window.Image();
      img.crossOrigin = "anonymous";
      const base = new window.Image();
      base.crossOrigin = "anonymous";
      await Promise.all([
        new Promise<void>((res, rej) => {
          img.onload = () => res();
          img.onerror = rej;
          img.src = src;
        }),
        new Promise<void>((res, rej) => {
          base.onload = () => res();
          base.onerror = rej;
          base.src = originalCutoutUrl;
        }),
      ]);
      if (cancelled) return;
      baseRef.current = base;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0);
      historyRef.current = [];
      redoRef.current = [];
      setCanUndo(false);
      setCanRedo(false);
      setDirty(false);
      dirtyRef.current = false;
      setBrush(defaultBrushSize(w, h));
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setReady(true);
      setStatus(`${w}×${h} · local refine`);
    };
    load().catch((e) => {
      console.error(e);
      setStatus("Failed to load cutout");
    });
    return () => {
      cancelled = true;
    };
  }, [originalCutoutUrl, workingCutoutUrl]);

  // Keep cursor radii in sync when brush/hardness/zoom change while visible.
  useEffect(() => {
    setCursor((c) => {
      if (!c.visible) return c;
      const canvas = canvasRef.current;
      if (!canvas) return c;
      const fit = getCanvasDisplayFitFromElement(canvas);
      const rings = cursorRingRadii(brush, hardness, fit.scale);
      return { ...c, outer: rings.outer, inner: rings.inner };
    });
  }, [brush, hardness, zoom]);

  useEffect(() => {
    return () => {
      if (cursorRafRef.current) cancelAnimationFrame(cursorRafRef.current);
      if (sizePreviewTimerRef.current) clearTimeout(sizePreviewTimerRef.current);
    };
  }, []);

  const undo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { willReadFrequently: true });
    const prev = historyRef.current.pop();
    if (!canvas || !ctx || !prev) return;
    const current = ctx.getImageData(0, 0, canvas.width, canvas.height);
    redoRef.current = [...redoRef.current, current];
    ctx.putImageData(prev, 0, 0);
    setCanUndo(historyRef.current.length > 0);
    setCanRedo(true);
    markDirty();
  };

  const redo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { willReadFrequently: true });
    const next = redoRef.current.pop();
    if (!canvas || !ctx || !next) return;
    const current = ctx.getImageData(0, 0, canvas.width, canvas.height);
    historyRef.current = [...historyRef.current, current];
    ctx.putImageData(next, 0, 0);
    setCanUndo(true);
    setCanRedo(redoRef.current.length > 0);
    markDirty();
  };

  const resetToAuto = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { willReadFrequently: true });
    const base = baseRef.current;
    if (!canvas || !ctx || !base) return;
    pushHistory();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(base, 0, 0, canvas.width, canvas.height);
    markDirty();
    setStatus("Restored automatic segmentation");
  };

  const runEdgeOp = (
    label: string,
    fn: () => ReturnType<typeof imageDataToBuffer> | null
  ) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { willReadFrequently: true });
    if (!canvas || !ctx) return;
    setEdgeBusy(true);
    try {
      const result = fn();
      if (!result) {
        setStatus(`${label}: skipped`);
        return;
      }
      pushHistory();
      ctx.putImageData(bufferToImageData(result), 0, 0);
      markDirty();
      setStatus(`${label} applied`);
    } finally {
      setEdgeBusy(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        panModeRef.current = true;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") panModeRef.current = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- undo/redo read latest refs
  }, []);

  const withCurrentBuffer = (
    op: (buf: ReturnType<typeof imageDataToBuffer>) => ReturnType<typeof imageDataToBuffer> | null
  ) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { willReadFrequently: true });
    if (!canvas || !ctx) return null;
    return op(imageDataToBuffer(ctx.getImageData(0, 0, canvas.width, canvas.height)));
  };

  const apply = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onApply(canvas.toDataURL("image/png"));
  };

  const handleClose = () => {
    if (dirtyRef.current) {
      const ok = window.confirm(
        "Discard unsaved mask refinements? Apply refinement to keep them."
      );
      if (!ok) return;
    }
    onClose();
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!ready) return;
    // Middle button or space-held pan
    if (e.button === 1 || panModeRef.current) {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      drawingRef.current = false;
      const start = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
      const onMove = (ev: PointerEvent) => {
        setPan({
          x: start.panX + (ev.clientX - start.x),
          y: start.panY + (ev.clientY - start.y),
        });
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      return;
    }
    if (e.button !== 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pushHistory();
    drawingRef.current = true;
    const mapped = clientToImagePixel(e.clientX, e.clientY, canvas);
    lastPointRef.current = { x: mapped.x, y: mapped.y };
    paintImagePoint(mapped.x, mapped.y);
    updateCursorFromClient(e.clientX, e.clientY);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    updateCursorFromClient(e.clientX, e.clientY, true);
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    e.preventDefault();

    const events =
      typeof e.nativeEvent.getCoalescedEvents === "function"
        ? e.nativeEvent.getCoalescedEvents()
        : [e.nativeEvent];

    for (const pe of events) {
      const mapped = clientToImagePixel(pe.clientX, pe.clientY, canvas);
      const last = lastPointRef.current;
      if (last) {
        const spacing = Math.max(brushRef.current * 0.22, 0.75);
        const pts = interpolateStrokePoints(
          last.x,
          last.y,
          mapped.x,
          mapped.y,
          spacing
        );
        for (const p of pts) paintImagePoint(p.x, p.y);
      } else {
        paintImagePoint(mapped.x, mapped.y);
      }
      lastPointRef.current = { x: mapped.x, y: mapped.y };
    }
  };

  const endStroke = (e?: React.PointerEvent<HTMLDivElement>) => {
    drawingRef.current = false;
    lastPointRef.current = null;
    // On touch, hide the brush ring after the stroke so it does not linger.
    if (e && e.pointerType === "touch") {
      setCursor((c) => ({ ...c, visible: false }));
    }
  };

  const previewStyle: React.CSSProperties =
    previewBg === "checker"
      ? {
          backgroundImage:
            "linear-gradient(45deg,#c8c8c8 25%,transparent 25%),linear-gradient(-45deg,#c8c8c8 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#c8c8c8 75%),linear-gradient(-45deg,transparent 75%,#c8c8c8 75%)",
          backgroundSize: "18px 18px",
          backgroundPosition: "0 0,0 9px,9px -9px,-9px 0",
          backgroundColor: "#f4f4f5",
        }
      : {
          background:
            previewBg === "custom"
              ? customBg
              : PREVIEW_BG[previewBg],
        };

  const modeHint =
    mode === "erase"
      ? "Paint over unwanted background areas."
      : "Paint over areas of the subject that were removed.";

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-forest/50 p-0 sm:items-center sm:p-4">
      <div
        className="ff-mask-workspace flex h-[100dvh] w-full max-w-6xl flex-col overflow-hidden border border-border bg-background shadow-xl sm:h-auto sm:max-h-[min(94dvh,920px)] sm:rounded-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Refine mask"
      >
        <div className="flex shrink-0 items-start justify-between gap-2 border-b border-border px-3 py-2.5 sm:px-4 sm:py-3">
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-semibold text-forest sm:text-lg">
              Refine mask
            </h3>
            <p className="truncate text-[11px] text-muted-foreground sm:text-xs">
              <span className="hidden sm:inline">
                Erase or restore edges locally. No cloud re-segmentation.
                {dirty ? " · " : ""}
              </span>
              {dirty ? (
                <span className="text-forest">Unsaved changes</span>
              ) : (
                <span className="sm:hidden">Local refine · no cloud</span>
              )}
            </p>
            {status && (
              <p className="mt-0.5 truncate text-[11px] text-sage-dark">
                {status}
              </p>
            )}
          </div>
          <div className="flex shrink-0 gap-1.5 sm:gap-2">
            <Button
              variant="outline"
              className="min-h-10 px-2.5 text-xs sm:min-h-11 sm:px-3 sm:text-sm"
              onClick={() => setShowBefore((v) => !v)}
            >
              {showBefore ? "Show edit" : "Before / after"}
            </Button>
            <Button
              variant="ghost"
              className="min-h-10 px-2.5 sm:min-h-11"
              onClick={handleClose}
            >
              Close
            </Button>
          </div>
        </div>

        {/* Preview — stable height; touch-action only here so tool panel scrolls */}
        <div
          ref={viewportRef}
          className={cn(
            "ff-mask-canvas-viewport relative flex-1 overflow-hidden",
            cursor.visible ? "cursor-none" : "cursor-crosshair"
          )}
          style={previewStyle}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endStroke}
          onPointerCancel={endStroke}
          onPointerLeave={(e) => {
            if (drawingRef.current) return;
            if (e.pointerType === "mouse") {
              setCursor((c) => ({ ...c, visible: false }));
            }
          }}
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") {
              updateCursorFromClient(e.clientX, e.clientY);
            }
          }}
          onWheel={(e) => {
            if (!e.ctrlKey && !e.metaKey) return;
            e.preventDefault();
            const delta = e.deltaY > 0 ? -0.08 : 0.08;
            setZoom((z) => Math.min(3, Math.max(0.4, Number((z + delta).toFixed(2)))));
          }}
        >
          <div
            className="relative flex h-full w-full items-center justify-center"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: "center center",
              willChange: "transform",
            }}
          >
            <canvas
              ref={canvasRef}
              className={cn(
                "max-h-full max-w-full object-contain",
                showBefore && "opacity-0"
              )}
              aria-label="Mask editing canvas"
              aria-hidden={showBefore}
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {showBefore && (
              <img
                src={originalCutoutUrl}
                alt="Automatic segmentation"
                className="absolute max-h-full max-w-full object-contain"
                draggable={false}
              />
            )}
          </div>

          {cursor.visible && !showBefore && (
            <div
              className="pointer-events-none absolute z-10"
              style={{
                left: cursor.x,
                top: cursor.y,
                width: cursor.outer * 2,
                height: cursor.outer * 2,
                transform: "translate(-50%, -50%)",
              }}
              aria-hidden
            >
              {/* Outer double outline */}
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  boxShadow:
                    "0 0 0 1px rgba(255,255,255,0.95), 0 0 0 2px rgba(20,30,20,0.85)",
                }}
              />
              {/* Soft-region indicator */}
              {hardness < 99.5 && cursor.inner < cursor.outer - 0.5 && (
                <div
                  className="absolute rounded-full"
                  style={{
                    left: "50%",
                    top: "50%",
                    width: cursor.inner * 2,
                    height: cursor.inner * 2,
                    transform: "translate(-50%, -50%)",
                    boxShadow:
                      "0 0 0 1px rgba(255,255,255,0.7), 0 0 0 2px rgba(20,30,20,0.55)",
                  }}
                />
              )}
              {/* Center crosshair */}
              <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2">
                <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-white mix-blend-difference" />
                <div className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-white mix-blend-difference" />
              </div>
            </div>
          )}
        </div>

        {/* Controls — independently scrollable; does not resize canvas */}
        <div className="ff-mask-tools max-h-[min(42dvh,420px)] shrink-0 space-y-2.5 overflow-y-auto overscroll-contain border-t border-border bg-surface px-3 py-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:space-y-3 sm:px-4 sm:py-3">
          <div className="grid grid-cols-2 gap-2">
            <Button
              className="min-h-11"
              variant={mode === "erase" ? "default" : "outline"}
              onClick={() => setMode("erase")}
            >
              Erase
            </Button>
            <Button
              className="min-h-11"
              variant={mode === "restore" ? "default" : "outline"}
              onClick={() => setMode("restore")}
            >
              Restore
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">{modeHint}</p>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm">
              <span className="flex justify-between text-muted-foreground">
                Brush size
                <span className="tabular-nums text-foreground">{brush}px</span>
              </span>
              <input
                type="range"
                className="ff-touch-range"
                min={8}
                max={160}
                value={brush}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                aria-valuetext={`${brush} pixels`}
              />
              <div className="flex flex-wrap gap-1.5">
                {BRUSH_SIZE_PRESETS.map((size) => (
                  <button
                    key={size}
                    type="button"
                    className={cn(
                      "min-h-9 rounded-md border px-2.5 text-xs font-medium",
                      brush === size
                        ? "border-forest bg-forest text-primary-foreground"
                        : "border-border bg-background"
                    )}
                    onClick={() => setBrushSize(size)}
                  >
                    {size}px
                  </button>
                ))}
              </div>
            </label>

            <label className="grid gap-1.5 text-sm">
              <span className="flex justify-between text-muted-foreground">
                Hardness
                <span className="tabular-nums text-foreground">
                  {Math.round(hardness)}%
                </span>
              </span>
              <input
                type="range"
                className="ff-touch-range"
                min={0}
                max={100}
                step={1}
                value={hardness}
                onChange={(e) => setBrushHardness(Number(e.target.value))}
              />
              <p className="text-[11px] text-muted-foreground">
                100% = crisp edge · 0% = soft feathered brush
              </p>
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              className="min-h-11"
              onClick={undo}
              disabled={!canUndo}
            >
              Undo
            </Button>
            <Button
              variant="outline"
              className="min-h-11"
              onClick={redo}
              disabled={!canRedo}
            >
              Redo
            </Button>
            <Button
              variant="outline"
              className="min-h-11"
              onClick={resetToAuto}
            >
              Reset to auto mask
            </Button>
          </div>

          <details className="rounded-xl border border-border bg-background p-3">
            <summary className="cursor-pointer text-sm font-medium text-forest">
              Edge tools (local, free)
            </summary>
            <div className="mt-3 space-y-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="grid gap-1 text-xs">
                  <span className="text-muted-foreground">
                    Smooth jagged edges · {smoothAmt}px
                  </span>
                  <input
                    type="range"
                    className="ff-touch-range"
                    min={1}
                    max={4}
                    value={smoothAmt}
                    onChange={(e) => setSmoothAmt(Number(e.target.value))}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="min-h-10"
                    disabled={edgeBusy}
                    onClick={() =>
                      runEdgeOp("Edge smooth", () =>
                        withCurrentBuffer((b) => smoothMaskEdges(b, smoothAmt))
                      )
                    }
                  >
                    Apply smooth
                  </Button>
                </label>
                <label className="grid gap-1 text-xs">
                  <span className="text-muted-foreground">
                    Feather · {featherAmt}px
                  </span>
                  <input
                    type="range"
                    className="ff-touch-range"
                    min={1}
                    max={8}
                    value={featherAmt}
                    onChange={(e) => setFeatherAmt(Number(e.target.value))}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="min-h-10"
                    disabled={edgeBusy}
                    onClick={() =>
                      runEdgeOp("Feather", () =>
                        withCurrentBuffer((b) => featherMaskEdges(b, featherAmt))
                      )
                    }
                  >
                    Apply feather
                  </Button>
                </label>
              </div>

              <div className="flex flex-wrap items-end gap-2">
                <label className="grid min-w-[8rem] flex-1 gap-1 text-xs">
                  <span className="text-muted-foreground">
                    Expand / contract · {morphPx}px
                  </span>
                  <input
                    type="range"
                    className="ff-touch-range"
                    min={1}
                    max={8}
                    value={morphPx}
                    onChange={(e) => setMorphPx(Number(e.target.value))}
                  />
                </label>
                <Button
                  size="sm"
                  variant="outline"
                  className="min-h-10"
                  disabled={edgeBusy}
                  onClick={() =>
                    runEdgeOp("Expand", () =>
                      withCurrentBuffer((b) => expandMask(b, morphPx))
                    )
                  }
                >
                  Expand
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="min-h-10"
                  disabled={edgeBusy}
                  onClick={() =>
                    runEdgeOp("Contract", () =>
                      withCurrentBuffer((b) => contractMask(b, morphPx))
                    )
                  }
                >
                  Contract
                </Button>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="min-h-10"
                  disabled={edgeBusy}
                  onClick={() =>
                    runEdgeOp("Remove fringe", () =>
                      withCurrentBuffer((b) => decontaminateEdgeColour(b))
                    )
                  }
                >
                  Remove edge halo
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="min-h-10"
                  disabled={edgeBusy}
                  onClick={() =>
                    runEdgeOp("Invert", () =>
                      withCurrentBuffer((b) => invertMask(b))
                    )
                  }
                >
                  Invert mask
                </Button>
              </div>

              <div>
                <p className="mb-2 text-xs font-medium text-muted-foreground">
                  Quick edge presets — local only, results vary by photo
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {EDGE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={edgeBusy}
                      className="rounded-xl border border-border bg-surface px-3 py-2 text-left transition hover:border-sage disabled:opacity-60"
                      onClick={() =>
                        runEdgeOp(preset.label, () =>
                          withCurrentBuffer((b) =>
                            applyEdgePreset(b, preset.id as EdgePresetId)
                          )
                        )
                      }
                    >
                      <span className="text-sm font-medium text-forest">
                        {preset.label}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-muted-foreground">
                        {preset.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </details>

          <details className="rounded-xl border border-border bg-background p-3">
            <summary className="cursor-pointer text-sm font-medium text-forest">
              Preview & view
            </summary>
            <div className="mt-3 space-y-3">
              <label className="grid gap-1.5 text-sm">
                <span className="text-muted-foreground">
                  Preview background (does not change export)
                </span>
                <select
                  className="min-h-11 rounded-md border border-border bg-background px-3"
                  value={previewBg}
                  onChange={(e) => setPreviewBg(e.target.value as PreviewBg)}
                >
                  <option value="checker">Checkerboard</option>
                  <option value="white">White</option>
                  <option value="black">Black</option>
                  <option value="light">Light grey</option>
                  <option value="dark">Dark grey</option>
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
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="min-h-10"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                >
                  Zoom in
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="min-h-10"
                  onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.25).toFixed(2))))}
                >
                  Zoom out
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="min-h-10"
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                >
                  Fit / reset view
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="min-h-10"
                  onClick={() => {
                    const canvas = canvasRef.current;
                    const viewport = viewportRef.current;
                    if (!canvas || !viewport) return;
                    const fit = getCanvasDisplayFitFromElement(canvas);
                    // Approximate 100% = 1 image px per CSS px relative to current fit
                    const next = fit.scale > 0 ? 1 / fit.scale : 1;
                    setZoom(
                      Math.min(3, Math.max(0.4, Number(next.toFixed(2))))
                    );
                    setPan({ x: 0, y: 0 });
                  }}
                >
                  100% pixels
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Drag with middle mouse to pan. Pinch or Ctrl+wheel to zoom.
                Zoom {zoom.toFixed(2)}×
              </p>
            </div>
          </details>

          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              variant="outline"
              className="min-h-12 flex-1 sm:flex-none"
              onClick={handleClose}
            >
              Cancel
            </Button>
            <Button className="min-h-12 flex-1 sm:ml-auto sm:flex-none" onClick={apply}>
              Apply refinement
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
