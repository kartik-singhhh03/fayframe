"use client";

import Image from "next/image";
import { ReloadIcon } from "@radix-ui/react-icons";
import { useScene } from "@/lib/editor/scene-context";
import { POSTER_TEMPLATES } from "@/constants/templates";

export default function CanvasPreview() {
  const { state, isProcessing } = useScene();
  const {
    selectedImage,
    removedBgImageUrl,
    isImageSetupDone,
    textSets,
    mode,
    popOutPreset,
    posterTemplateId,
  } = state;

  const poster = POSTER_TEMPLATES.find((t) => t.id === posterTemplateId);

  if (!selectedImage) {
    return (
      <div className="ff-canvas-wrap flex items-center justify-center p-8 text-center">
        <p className="text-muted-foreground">
          Upload a photo to start. One cutout powers every studio mode.
        </p>
      </div>
    );
  }

  return (
    <div className="ff-canvas-wrap">
      {(isProcessing || !isImageSetupDone) && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/70">
          <span className="flex items-center gap-2 text-sm">
            <ReloadIcon className="animate-spin" /> Separating subject…
          </span>
        </div>
      )}

      <div className="relative min-h-[400px] w-full p-4">
        {mode === "poster" && poster && (
          <div
            className="pointer-events-none absolute inset-4 z-0 rounded-lg"
            style={{ background: poster.background }}
          />
        )}

        {mode === "pop-out" && (
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 z-[1] -translate-x-1/2 -translate-y-[42%] rounded-md border-[10px] border-white bg-white shadow-2xl"
            style={{
              width: popOutPreset === "phone" ? "42%" : "58%",
              height: popOutPreset === "phone" ? "58%" : "48%",
              borderRadius: popOutPreset === "phone" ? "1.4rem" : "0.35rem",
              borderBottomWidth: popOutPreset === "polaroid" ? "2.5rem" : "10px",
            }}
          />
        )}

        {isImageSetupDone && (
          <Image
            src={selectedImage}
            alt="Original"
            fill
            className="object-contain"
            unoptimized
          />
        )}

        {isImageSetupDone &&
          mode !== "pop-out" &&
          textSets.map((textSet) => (
            <div
              key={textSet.id}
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
                textAlign: "center",
                fontSize: `${textSet.fontSize}px`,
                fontWeight: textSet.fontWeight,
                fontFamily: textSet.fontFamily,
                opacity: textSet.opacity,
                letterSpacing: `${textSet.letterSpacing}px`,
                transformStyle: "preserve-3d",
                zIndex: 2,
              }}
            >
              {textSet.text}
            </div>
          ))}

        {mode === "poster" && poster && isImageSetupDone && (
          <div className="pointer-events-none absolute inset-x-6 bottom-8 z-[3] text-center">
            <p
              className="ff-display text-4xl font-bold md:text-6xl"
              style={{ color: poster.accent }}
            >
              {poster.headline}
            </p>
            <p className="mt-1 text-sm tracking-[0.25em] text-white/80">
              {poster.subhead}
            </p>
          </div>
        )}

        {removedBgImageUrl && isImageSetupDone && (
          <Image
            src={removedBgImageUrl}
            alt="Subject cutout"
            fill
            className="object-contain"
            style={{ zIndex: 4 }}
            unoptimized
          />
        )}
      </div>
    </div>
  );
}
