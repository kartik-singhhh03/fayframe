"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import Authenticate from "@/components/authenticate";
import { Button } from "@/components/ui/button";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Safe internal path for OAuth return, e.g. /studio?restored=1 */
  redirectTo: string;
  title?: string;
  description?: string;
  onOpenTrack?: () => void;
};

/**
 * Non-destructive sign-in overlay — keeps the editor mounted underneath
 * so IndexedDB drafts remain consistent during Google OAuth.
 */
export default function SignInResumeSheet({
  open,
  onClose,
  redirectTo,
  title = "Your creation is almost ready",
  description = "Sign in to continue where you left off. Your current project is saved in this browser and will be restored after sign-in.",
  onOpenTrack,
}: Props) {
  useEffect(() => {
    if (!open) return;
    onOpenTrack?.();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open, onOpenTrack]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Dismiss sign-in"
        className="absolute inset-0 bg-forest/45"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ff-signin-resume-title"
        className="relative z-10 w-full max-w-md rounded-t-2xl border border-border bg-background p-5 shadow-2xl sm:rounded-2xl pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2
              id="ff-signin-resume-title"
              className="text-lg font-semibold text-forest"
            >
              {title}
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
          </div>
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
        <Authenticate redirectTo={redirectTo} embedded />
        <Button
          type="button"
          variant="ghost"
          className="mt-3 min-h-11 w-full"
          onClick={onClose}
        >
          Continue as guest
        </Button>
      </div>
    </div>
  );
}
