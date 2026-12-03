"use client";

import Image from "next/image";
import { ReloadIcon } from "@radix-ui/react-icons";
import { Button } from "@/components/ui/button";
import { useScene } from "@/lib/editor/scene-context";
import type { TextSet } from "@/lib/editor/types";

function TextLayerPreview({ textSet }: { textSet: TextSet }) {
  if (textSet.visible === false) return null;
  const z = (textSet.depth || "behind") === "front" ? 5 : 2;
  return (
    <div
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
        fontFamily: textSet.fontFamily,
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

function ViewportSlider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="grid min-w-[7.5rem] flex-1 gap-1 text-[11px]">
      <span className="flex justify-between text-muted-foreground">
        <span>{label}</span>
        <span>{Number.isInteger(step) ? value : value.toFixed(2)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[var(--ff-ember)]"
      />
    </label>
  );
}

export default function CanvasPreview() {
  const {
    state,
    isProcessing,
    updateViewport,
    resetViewport,
    setShowBefore,
  } = useScene();
  const {
    selectedImage,
    removedBgImageUrl,
    isImageSetupDone,
    textSets,
    imageViewport,
    showBefore,
  } = state;

  if (!selectedImage) {
    return (
      <div className="ff-canvas-wrap flex flex-col items-center justify-center gap-3 p-6 text-center sm:p-8">
        <p className="ff-display text-2xl md:text-3xl">
          Text goes <span style={{ color: "var(--ff-ember)" }}>behind</span>{" "}
          your subject
        </p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Upload a photo. We separate the subject on-device, then you place bold
          typography behind it — customize and download.
        </p>
      </div>
    );
  }

  const behind = textSets.filter((t) => (t.depth || "behind") === "behind");
  const front = textSets.filter((t) => t.depth === "front");
  const vp = imageViewport;
  const showLayers = isImageSetupDone && !showBefore;

  return (
    <div className="space-y-3">
      <div className="ff-canvas-wrap">
        {(isProcessing || !isImageSetupDone) && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/70">
            <span className="flex items-center gap-2 text-sm">
              <ReloadIcon className="animate-spin" /> Detecting subject…
            </span>
          </div>
        )}

        <div
          className="relative mx-auto aspect-square w-full max-h-[min(70vh,720px)] min-h-[240px] sm:min-h-[360px]"
          style={{
            clipPath: `inset(${vp.cropTop * 100}% ${vp.cropRight * 100}% ${vp.cropBottom * 100}% ${vp.cropLeft * 100}%)`,
          }}
        >
          <div
            className="absolute inset-0"
            style={{
              transform: `translate(${vp.offsetX}%, ${vp.offsetY}%) scale(${vp.zoom})`,
              transformOrigin: "center center",
            }}
          >
            {isImageSetupDone && (
              <Image
                src={selectedImage}
                alt="Original"
                fill
                className="object-contain"
                unoptimized
                sizes="(max-width: 768px) 100vw, 60vw"
              />
            )}

            {showLayers &&
              behind.map((textSet) => (
                <TextLayerPreview key={textSet.id} textSet={textSet} />
              ))}

            {removedBgImageUrl && showLayers && (
              <Image
                src={removedBgImageUrl}
                alt="Subject cutout"
                fill
                className="object-contain"
                style={{ zIndex: 4 }}
                unoptimized
                sizes="(max-width: 768px) 100vw, 60vw"
              />
            )}

            {showLayers &&
              front.map((textSet) => (
                <TextLayerPreview key={textSet.id} textSet={textSet} />
              ))}
          </div>
        </div>
      </div>

      {isImageSetupDone && (
        <div className="ff-viewport-toolbar space-y-2 rounded-xl border border-border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={showBefore ? "default" : "outline"}
              onClick={() => setShowBefore(!showBefore)}
            >
              {showBefore ? "Show after" : "Before / after"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={resetViewport}
            >
              Reset position
            </Button>
          </div>
          <div className="flex flex-wrap gap-3">
            <ViewportSlider
              label="Zoom"
              value={vp.zoom}
              min={1}
              max={3}
              step={0.05}
              onChange={(zoom) => updateViewport({ zoom })}
            />
            <ViewportSlider
              label="Pan X"
              value={vp.offsetX}
              min={-40}
              max={40}
              step={1}
              onChange={(offsetX) => updateViewport({ offsetX })}
            />
            <ViewportSlider
              label="Pan Y"
              value={vp.offsetY}
              min={-40}
              max={40}
              step={1}
              onChange={(offsetY) => updateViewport({ offsetY })}
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <ViewportSlider
              label="Crop top"
              value={vp.cropTop}
              min={0}
              max={0.3}
              step={0.01}
              onChange={(cropTop) => updateViewport({ cropTop })}
            />
            <ViewportSlider
              label="Crop bottom"
              value={vp.cropBottom}
              min={0}
              max={0.3}
              step={0.01}
              onChange={(cropBottom) => updateViewport({ cropBottom })}
            />
            <ViewportSlider
              label="Crop left"
              value={vp.cropLeft}
              min={0}
              max={0.3}
              step={0.01}
              onChange={(cropLeft) => updateViewport({ cropLeft })}
            />
            <ViewportSlider
              label="Crop right"
              value={vp.cropRight}
              min={0}
              max={0.3}
              step={0.01}
              onChange={(cropRight) => updateViewport({ cropRight })}
            />
          </div>
        </div>
      )}
    </div>
  );
}
