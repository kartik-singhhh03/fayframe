"use client";

import Image from "next/image";
import { useScene } from "@/lib/editor/scene-context";
import { POP_OUT_TEMPLATES } from "@/lib/editor/popout-templates";

/**
 * Preview mirrors popout-compose math in CSS:
 * original photo clipped to the window; cutout uses the same object-contain
 * box (with lift) and can overlap the top border / space above the card.
 */
export default function PopOutPreview() {
  const { state } = useScene();
  const { selectedImage, removedBgImageUrl, isImageSetupDone, popOutPreset } =
    state;
  const config = POP_OUT_TEMPLATES[popOutPreset];

  if (!selectedImage || !isImageSetupDone) return null;

  const shortRatio = config.cardShortSideRatio * 100;
  const cardWidth = `${Math.min(shortRatio, 72)}%`;
  const aspect = config.cardAspect;
  const topInset = `${config.windowInset.top * 100}%`;
  const rightInset = `${config.windowInset.right * 100}%`;
  const bottomInset = `${config.windowInset.bottom * 100}%`;
  const leftInset = `${config.windowInset.left * 100}%`;
  const lift = `${config.subjectLift * 100}%`;

  return (
    <div
      className="relative flex min-h-[420px] w-full items-center justify-center overflow-hidden rounded-xl"
      style={{
        background: `linear-gradient(160deg, ${config.stageBackground}, #050505)`,
      }}
    >
      {/* Contact shadow */}
      <div
        className="pointer-events-none absolute left-1/2 z-[1]"
        style={{
          width: "46%",
          height: "3.5%",
          bottom: "14%",
          transform: "translateX(-50%)",
          background: config.contactShadow.color,
          filter: "blur(14px)",
          borderRadius: "50%",
        }}
      />

      <div
        className="relative z-[2]"
        style={{
          width: cardWidth,
          aspectRatio: `${aspect}`,
          transform: `rotate(${config.rotationDeg}deg)`,
          transformOrigin: "center center",
        }}
      >
        {/* Drop shadow */}
        <div
          className="absolute inset-0 -z-10"
          style={{
            background: config.frameColor,
            borderRadius: `${config.cornerRadius * 100}%`,
            boxShadow: `${config.shadow.offsetX}px ${config.shadow.offsetY}px ${config.shadow.blur}px ${config.shadow.color}`,
          }}
        />

        {/* Frame */}
        <div
          className="absolute inset-0"
          style={{
            background: config.frameColor,
            borderRadius: `${Math.max(config.cornerRadius * 40, 4)}px`,
          }}
        />

        {/* Photo window — original clipped */}
        <div
          className="absolute overflow-hidden"
          style={{
            top: topInset,
            right: rightInset,
            bottom: bottomInset,
            left: leftInset,
          }}
        >
          <div
            className="absolute inset-x-0"
            style={{
              top: `-${lift}`,
              bottom: 0,
            }}
          >
            <Image
              src={selectedImage}
              alt="Framed photo"
              fill
              className="object-contain"
              unoptimized
            />
          </div>
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(0,0,0,0.1), transparent 35%, rgba(0,0,0,0.14))",
            }}
          />
        </div>

        {/*
          Cutout layer: same contain box as the photo (with lift).
          Clip excludes left/right/bottom frame borders so the subject
          only breaks over the top edge.
        */}
        {removedBgImageUrl && (
          <div
            className="pointer-events-none absolute inset-0 overflow-visible"
            style={{
              // Allow overflow above the card; hide left/right/bottom frame borders.
              clipPath: `inset(-48% ${config.windowInset.right * 100}% ${config.windowInset.bottom * 100}% ${config.windowInset.left * 100}%)`,
            }}
          >
            <div
              className="absolute"
              style={{
                top: topInset,
                right: rightInset,
                bottom: bottomInset,
                left: leftInset,
              }}
            >
              <div
                className="absolute inset-x-0"
                style={{
                  top: `-${lift}`,
                  bottom: 0,
                }}
              >
                <Image
                  src={removedBgImageUrl}
                  alt="Pop-out subject"
                  fill
                  className="object-contain drop-shadow-[0_8px_18px_rgba(0,0,0,0.35)]"
                  unoptimized
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
