"use client";

import { useEffect } from "react";
import { Camera, ImageIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = {
  open: boolean;
  onClose: () => void;
  onPickGallery: () => void;
  onTakePhoto: () => void;
};

/**
 * Mobile photo source chooser.
 * Gallery input must NOT use capture; camera input uses capture="environment".
 */
export default function PhotoSourceSheet({
  open,
  onClose,
  onPickGallery,
  onTakePhoto,
}: Props) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex flex-col justify-end sm:items-center sm:justify-center">
      <button
        type="button"
        aria-label="Dismiss photo options"
        className="absolute inset-0 bg-forest/40"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="photo-source-title"
        className="relative z-10 w-full rounded-t-2xl border border-border bg-background p-4 shadow-2xl sm:max-w-md sm:rounded-2xl sm:p-5 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]"
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2
            id="photo-source-title"
            className="text-base font-semibold text-forest"
          >
            Add a photo
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-11 w-11 shrink-0"
            onClick={onClose}
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
        <p className="mb-4 text-sm text-muted-foreground">
          Choose a photo from your gallery, or take a new one with the camera.
        </p>
        <div className="space-y-3">
          <Button
            type="button"
            className="min-h-12 w-full justify-start gap-3"
            onClick={() => {
              onClose();
              window.setTimeout(() => onPickGallery(), 50);
            }}
          >
            <ImageIcon className="h-5 w-5 shrink-0" aria-hidden />
            Choose from gallery
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-12 w-full justify-start gap-3"
            onClick={() => {
              onClose();
              window.setTimeout(() => onTakePhoto(), 50);
            }}
          >
            <Camera className="h-5 w-5 shrink-0" aria-hidden />
            Take a photo
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="min-h-12 w-full"
            onClick={onClose}
          >
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}
