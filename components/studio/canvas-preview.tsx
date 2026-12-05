"use client";

import { useEffect, useRef, useState } from "react";
import { ReloadIcon } from "@radix-ui/react-icons";
import {
  captureCompositionSnapshot,
  renderComposition,
} from "@/lib/editor/compose";
import { registerDecodedImage } from "@/lib/editor/image-source";
import { useScene } from "@/lib/editor/scene-context";
import { cn } from "@/lib/utils";

/** Live preview max edge — same renderer as export, lower backing store. */
const PREVIEW_MAX_EDGE = 1280;

/**
 * Canvas preview — uses the same `renderComposition` pipeline as export so
 * typography, crop, zoom and layer order stay pixel-consistent.
 */
export default function CanvasPreview({
  className,
  fillHeight = false,
}: {
  className?: string;
  /** Prefer filling available height on large mobile shells — still keeps aspect. */
  fillHeight?: boolean;
}) {
  const { state, isProcessing, activeForegroundUrl } = useScene();
  const {
    selectedImage,
    isImageSetupDone,
    textSets,
    imageViewport,
    showBefore,
  } = state;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [aspect, setAspect] = useState(1);
  const [renderError, setRenderError] = useState(false);
  const [fontEpoch, setFontEpoch] = useState(0);
  const renderGen = useRef(0);

  const fontKey = textSets
    .map((t) => `${t.id}:${t.fontFamily}:${t.fontWeight}`)
    .join("|");

  useEffect(() => {
    setRenderError(false);
  }, [selectedImage]);

  useEffect(() => {
    const onReady = () => setFontEpoch((n) => n + 1);
    window.addEventListener("ff-font-ready", onReady);
    return () => window.removeEventListener("ff-font-ready", onReady);
  }, []);

  useEffect(() => {
    if (!selectedImage) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gen = ++renderGen.current;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const snapshot = captureCompositionSnapshot({
            backgroundSrc: selectedImage,
            foregroundSrc:
              isImageSetupDone && !showBefore ? activeForegroundUrl : null,
            textSets: isImageSetupDone && !showBefore ? textSets : [],
            viewport: imageViewport,
            showBefore,
          });
          const result = await renderComposition(snapshot, canvas, {
            maxEdge: PREVIEW_MAX_EDGE,
          });
          if (cancelled || gen !== renderGen.current) return;
          if (result.width > 0 && result.height > 0) {
            setAspect(result.width / result.height);
          }
          setRenderError(false);
        } catch (err) {
          if (cancelled || gen !== renderGen.current) return;
          setRenderError(true);
          if (process.env.NODE_ENV !== "production") {
            console.warn("[fayframe preview]", err);
          }
        }
      })();
    }, 48);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    selectedImage,
    activeForegroundUrl,
    isImageSetupDone,
    textSets,
    imageViewport,
    showBefore,
    fontEpoch,
    fontKey,
  ]);

  // Keep decoded-element registry warm for export reuse (hidden probe img).
  useEffect(() => {
    if (!selectedImage) return;
    if (!(selectedImage.startsWith("blob:") || selectedImage.startsWith("data:"))) {
      return;
    }
    const img = new window.Image();
    img.onload = () => registerDecodedImage(selectedImage, img);
    img.src = selectedImage;
    return () => {
      img.onload = null;
    };
  }, [selectedImage]);

  useEffect(() => {
    if (!activeForegroundUrl) return;
    if (
      !(
        activeForegroundUrl.startsWith("blob:") ||
        activeForegroundUrl.startsWith("data:")
      )
    ) {
      return;
    }
    const img = new window.Image();
    img.onload = () => registerDecodedImage(activeForegroundUrl, img);
    img.src = activeForegroundUrl;
    return () => {
      img.onload = null;
    };
  }, [activeForegroundUrl]);

  if (!selectedImage) {
    return null;
  }

  const detecting =
    Boolean(selectedImage) && (isProcessing || !isImageSetupDone);

  return (
    <div
      className={cn(
        "ff-canvas-wrap relative w-full",
        fillHeight && "ff-canvas-wrap--fill",
        className
      )}
      data-preview-state={
        detecting ? "detecting" : isImageSetupDone ? "composed" : "image-ready"
      }
      style={{ minHeight: 240 }}
    >
      <div
        className="relative mx-auto w-full min-h-[240px] sm:min-h-[320px]"
        style={{
          aspectRatio: `${aspect}`,
          maxHeight: fillHeight ? "min(58dvh, 560px)" : "min(62dvh, 640px)",
          width: "100%",
        }}
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full object-contain"
          aria-label="Composition preview"
        />
      </div>

      {renderError && (
        <p className="px-3 py-2 text-center text-xs text-destructive">
          Preview could not render this composition. Try re-uploading as JPG or
          PNG.
        </p>
      )}

      {detecting && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3 sm:inset-0 sm:items-center sm:bottom-auto">
          <span className="flex max-w-[min(100%,22rem)] items-center gap-2 rounded-full border border-border bg-surface/95 px-4 py-2 text-sm shadow-md backdrop-blur-sm">
            <ReloadIcon className="h-4 w-4 shrink-0 animate-spin text-forest" />
            <span className="text-left leading-snug">
              <span className="block font-medium text-forest">
                Detecting subject
              </span>
              <span className="block text-xs text-muted-foreground">
                Your photo stays visible while the mask is prepared…
              </span>
            </span>
          </span>
        </div>
      )}
    </div>
  );
}
