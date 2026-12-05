"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";

const BENEFITS = [
  "Unlimited downloads across Text Behind Image and Remove Background",
  "Full creative editing toolkit — every control stays unlocked",
  "Premium fonts, effects, and high-quality exports",
  "No download interruptions while you create",
];

export default function DownloadUpsellModal({
  open,
  onOpenChange,
  onUpgrade,
  mode = "exhausted",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpgrade: () => void;
  /** after_third: celebrate completing the free allowance; exhausted: fourth+ attempt */
  mode?: "after_third" | "exhausted";
}) {
  const afterThird = mode === "after_third";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md border-border bg-[#FAF9F5] p-6 sm:p-7 max-md:left-0 max-md:right-0 max-md:top-auto max-md:bottom-0 max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-t-2xl max-md:rounded-b-none max-md:pb-[max(1.25rem,env(safe-area-inset-bottom))] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95">
        <DialogHeader className="space-y-2 text-left">
          <DialogTitle className="font-serif text-2xl tracking-tight text-forest">
            {afterThird
              ? "You've used your 3 free downloads!"
              : "Upgrade to keep downloading"}
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
            Your creative workspace is still yours. Upgrade to Fayframe Pro for
            unlimited downloads and keep creating without interruptions.
          </DialogDescription>
        </DialogHeader>

        <ul className="mt-2 space-y-2.5">
          {BENEFITS.map((item) => (
            <li key={item} className="flex gap-2.5 text-sm text-forest/90">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-forest/10 text-forest">
                <Check className="h-3.5 w-3.5" aria-hidden />
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <DialogFooter className="mt-5 flex-col gap-2 sm:flex-col">
          <Button
            className="min-h-11 w-full bg-forest text-ivory hover:bg-forest/90"
            onClick={() => {
              onOpenChange(false);
              onUpgrade();
            }}
          >
            Upgrade to Pro
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 w-full"
            onClick={() => onOpenChange(false)}
          >
            Keep editing
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
