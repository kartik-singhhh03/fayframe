"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type BottomSheetProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  /** Near-full height for dense panels */
  tall?: boolean;
  footer?: React.ReactNode;
  className?: string;
};

export default function BottomSheet({
  open,
  onClose,
  title,
  children,
  tall = false,
  footer,
  className,
}: BottomSheetProps) {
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
    <div className="fixed inset-0 z-50 flex flex-col justify-end md:hidden">
      <button
        type="button"
        aria-label="Close panel"
        className="absolute inset-0 bg-forest/40"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "relative z-10 flex w-full flex-col rounded-t-2xl border border-border bg-background shadow-2xl",
          "pb-[env(safe-area-inset-bottom,0px)]",
          tall ? "max-h-[min(92dvh,920px)]" : "max-h-[min(72dvh,640px)]",
          className
        )}
      >
        <div className="flex shrink-0 flex-col items-center pt-2">
          <div
            className="mb-2 h-1.5 w-10 rounded-full bg-border"
            aria-hidden
          />
          <div className="flex w-full items-center justify-between gap-3 px-4 pb-3">
            <h2 className="text-base font-semibold text-forest">{title}</h2>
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
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
          {children}
        </div>
        {footer && (
          <div className="shrink-0 border-t border-border bg-surface px-4 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
