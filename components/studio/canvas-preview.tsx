"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ReloadIcon } from "@radix-ui/react-icons";
import { viewportCssFilter } from "@/lib/editor/compose";
import {
  ensureFontLoaded,
  quoteFontFamily,
} from "@/lib/editor/font-loader";
import { registerDecodedImage } from "@/lib/editor/image-source";
import { useScene } from "@/lib/editor/scene-context";
import type { TextSet } from "@/lib/editor/types";
import { cn } from "@/lib/utils";

function TextLayerPreview({
  textSet,
  fontEpoch,
}: {
  textSet: TextSet;
  fontEpoch: number;
}) {
  if (textSet.visible === false) return null;
  const z = (textSet.depth || "behind") === "front" ? 5 : 2;
  return (
    <div
      key={`${textSet.id}-${textSet.fontFamily}-${fontEpoch}`}
      data-font-family={textSet.fontFamily}
      style={{
        position: "absolute",
        top: `${50 - textSet.top}%`,
        left: `${textSet.left + 50}%`,
        transform: `
          translate(-50%, -50%)
          rotate(${textSet.rotation}deg)
          perspective(1000px)
          rotateX(${textSet.tiltX}deg)
          rotateY(${textSet.tiltY}deg)
        `,
        color: textSet.color,
        textAlign: textSet.textAlign || "center",
        fontSize: `clamp(1.25rem, ${textSet.fontSize * 0.12}vw, ${textSet.fontSize}px)`,
        fontWeight: textSet.fontWeight,
        fontFamily: `${quoteFontFamily(textSet.fontFamily)}, sans-serif`,
        opacity: textSet.opacity,
        letterSpacing: `${textSet.letterSpacing}px`,
        lineHeight: textSet.lineHeight || 1.05,
        whiteSpace: "pre-wrap",
        WebkitTextStroke:
          textSet.strokeWidth > 0
            ? `${textSet.strokeWidth}px ${textSet.strokeColor}`
            : undefined,
        textShadow:
          textSet.shadowSize > 0
            ? `0 ${textSet.shadowSize}px ${textSet.shadowSize * 2}px ${textSet.shadowColor}`
            : undefined,
        transformStyle: "preserve-3d",
        zIndex: z,
        maxWidth: "92%",
        pointerEvents: "none",
      }}
    >
      {textSet.text}
    </div>
  );
}

/** Prefer native <img> for blob/data URLs — more reliable on Android Chrome. */
function PreviewImage({
  src,
  alt,
  zIndex,
}: {
  src: string;
  alt: string;
  zIndex?: number;
}) {
  const local = src.startsWith("blob:") || src.startsWith("data:");
  const onDecoded = (el: HTMLImageElement | null) => {
    if (!el) return;
    // Register as soon as the element is mounted if already complete,
    // and again on load — export reuses this decoded drawable.
    const register = () => {
      if (el.naturalWidth || el.width) {
        registerDecodedImage(src, el);
      }
    };
    if (el.complete) register();
  };

  if (local) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        ref={onDecoded}
        src={src}
        alt={alt}
        className="absolute inset-0 h-full w-full object-contain"
        style={zIndex != null ? { zIndex } : undefined}
        draggable={false}
        onLoad={(e) => registerDecodedImage(src, e.currentTarget)}
      />
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      fill
      className="object-contain"
      style={zIndex != null ? { zIndex } : undefined}
      unoptimized
      priority
      sizes="(max-width: 768px) 100vw, 60vw"
      onLoadingComplete={(img) => registerDecodedImage(src, img)}
    />
  );
}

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
  const [fontEpoch, setFontEpoch] = useState(0);
  const [imgError, setImgError] = useState(false);
  const fontKey = textSets
    .map((t) => `${t.id}:${t.fontFamily}:${t.fontWeight}`)
    .join("|");

  useEffect(() => {
    setImgError(false);
  }, [selectedImage]);

  useEffect(() => {
    let cancelled = false;
    const families = Array.from(
      new Set(textSets.map((t) => t.fontFamily).filter(Boolean))
    );
    if (!families.length) return;
    void (async () => {
      await Promise.all(families.map((f) => ensureFontLoaded(f)));
      if (!cancelled) setFontEpoch((n) => n + 1);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fontKey]);

  useEffect(() => {
    const onReady = () => setFontEpoch((n) => n + 1);
    window.addEventListener("ff-font-ready", onReady);
    return () => window.removeEventListener("ff-font-ready", onReady);
  }, []);

  if (!selectedImage) {
    return null;
  }

  const behind = textSets
    .filter((t) => (t.depth || "behind") === "behind")
    .slice()
    .sort((a, b) => (a.zIndex || a.id) - (b.zIndex || b.id));
  const front = textSets
    .filter((t) => t.depth === "front")
    .slice()
    .sort((a, b) => (a.zIndex || a.id) - (b.zIndex || b.id));
  const vp = imageViewport;
  const showLayers = isImageSetupDone && !showBefore;
  const filterCss = viewportCssFilter(vp);

  const detecting = Boolean(selectedImage) && (isProcessing || !isImageSetupDone);

  return (
    <div
      className={cn(
        "ff-canvas-wrap relative w-full",
        fillHeight && "ff-canvas-wrap--fill",
        className
      )}
      data-preview-state={
        detecting ? "detecting" : showLayers ? "composed" : "image-ready"
      }
      /* Hard floor — defeats flex/percentage collapse on Android Chrome. */
      style={{ minHeight: 240 }}
    >
      {/* Always reserve aspect-ratio space — never collapse to 0 on mobile. */}
      <div
        className="relative mx-auto w-full min-h-[240px] sm:min-h-[320px]"
        style={{
          aspectRatio: "1 / 1",
          maxHeight: fillHeight ? "min(58dvh, 560px)" : "min(62dvh, 640px)",
          width: "100%",
          clipPath: `inset(${vp.cropTop * 100}% ${vp.cropRight * 100}% ${vp.cropBottom * 100}% ${vp.cropLeft * 100}%)`,
        }}
      >
        <div
          className="absolute inset-0"
          style={{
            transform: `translate(${vp.offsetX}%, ${vp.offsetY}%) rotate(${vp.rotation || 0}deg) scale(${vp.zoom * (vp.flipH ? -1 : 1)}, ${vp.zoom * (vp.flipV ? -1 : 1)})`,
            transformOrigin: "center center",
            filter: filterCss,
          }}
          onErrorCapture={() => setImgError(true)}
        >
          <PreviewImage src={selectedImage} alt="Original" />

          {showLayers &&
            behind.map((textSet) => (
              <TextLayerPreview
                key={textSet.id}
                textSet={textSet}
                fontEpoch={fontEpoch}
              />
            ))}

          {activeForegroundUrl && showLayers && (
            <PreviewImage
              src={activeForegroundUrl}
              alt="Subject cutout"
              zIndex={4}
            />
          )}

          {showLayers &&
            front.map((textSet) => (
              <TextLayerPreview
                key={textSet.id}
                textSet={textSet}
                fontEpoch={fontEpoch}
              />
            ))}
        </div>
      </div>

      {imgError && (
        <p className="px-3 py-2 text-center text-xs text-destructive">
          Preview could not display this photo. Try re-uploading as JPG or PNG.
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
