"use client";

import { useEffect, useRef, useState } from "react";
import { useScene } from "@/lib/editor/scene-context";
import { composePopOutDetailed } from "@/lib/editor/popout-compose";
import type { HeldSuitability } from "@/lib/editor/scenes/polaroid";

/**
 * Live preview uses the exact same Canvas scene-graph pipeline as export.
 */
export default function PopOutPreview() {
  const { state } = useScene();
  const {
    selectedImage,
    removedBgImageUrl,
    isImageSetupDone,
    popOutPreset,
    polaroidVariant,
    popOutControls,
  } = state;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [heldInfo, setHeldInfo] = useState<HeldSuitability | null>(null);

  useEffect(() => {
    if (
      !selectedImage ||
      !removedBgImageUrl ||
      !isImageSetupDone ||
      !canvasRef.current
    ) {
      return;
    }

    let cancelled = false;
    const run = async () => {
      setRendering(true);
      try {
        const result = await composePopOutDetailed({
          canvas: canvasRef.current!,
          originalSrc: selectedImage,
          cutoutSrc: removedBgImageUrl,
          preset: popOutPreset,
          polaroidVariant,
          controls: popOutControls,
          mimeType: "image/png",
        });
        if (!cancelled) {
          setPreviewUrl(result.dataUrl);
          setHeldInfo(
            polaroidVariant === "held" ? result.heldSuitability || null : null
          );
        }
      } catch (err) {
        console.error("Pop-out preview render failed", err);
      } finally {
        if (!cancelled) setRendering(false);
      }
    };

    const handle = window.setTimeout(run, 40);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [
    selectedImage,
    removedBgImageUrl,
    isImageSetupDone,
    popOutPreset,
    polaroidVariant,
    popOutControls,
  ]);

  if (!selectedImage || !isImageSetupDone) return null;

  return (
    <div className="relative flex min-h-[420px] w-full flex-col items-center justify-center overflow-hidden rounded-xl bg-[#12110f]">
      <canvas ref={canvasRef} className="hidden" />
      {heldInfo && !heldInfo.suitable && (
        <div className="absolute left-3 right-3 top-3 z-10 rounded-lg border border-amber-500/40 bg-amber-950/80 px-3 py-2 text-xs text-amber-100">
          <p className="font-medium">Held scene blocked for this photo</p>
          <p className="mt-1 opacity-90">{heldInfo.reason}</p>
        </div>
      )}
      {previewUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={previewUrl}
          alt="Pop-out preview"
          className="max-h-[70vh] w-full object-contain"
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          {rendering ? "Rendering scene…" : "Preparing preview…"}
        </p>
      )}
      {rendering && previewUrl && (
        <span className="absolute bottom-3 right-3 rounded-md bg-black/50 px-2 py-1 text-[10px] uppercase tracking-wider text-white/80">
          Updating
        </span>
      )}
    </div>
  );
}
