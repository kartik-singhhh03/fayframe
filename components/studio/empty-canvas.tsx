"use client";

import Image from "next/image";
import { Button } from "@/components/ui/button";
import {
  STUDIO_SAMPLES,
  fetchSampleAsFile,
  type SampleImage,
} from "@/lib/editor/samples";

export default function EmptyCanvas({
  onUpload,
  onSample,
  isProcessing,
}: {
  onUpload: () => void;
  onSample: (sample: SampleImage) => Promise<void>;
  isProcessing?: boolean;
}) {
  return (
    <div className="ff-canvas-wrap flex flex-col items-center justify-center gap-5 p-6 text-center sm:gap-6 sm:p-8 lg:p-10">
      <div className="mx-auto max-w-md space-y-2">
        <p className="ff-display text-2xl md:text-3xl">
          Text goes <span style={{ color: "var(--forest)" }}>behind</span> your
          subject
        </p>
        <p className="text-sm text-muted-foreground md:text-base">
          Upload a photo. We separate the subject on-device, then you place bold
          typography behind it — customize and download.
        </p>
      </div>

      <Button
        type="button"
        size="lg"
        className="min-h-12 rounded-full px-8"
        onClick={onUpload}
        disabled={isProcessing}
      >
        {isProcessing ? "Processing…" : "Upload photo"}
      </Button>

      <p className="text-xs text-muted-foreground">
        JPG, PNG, or WEBP · up to 25&nbsp;MB · processing stays in your browser
      </p>

      {STUDIO_SAMPLES.length > 0 && (
        <div className="mx-auto w-full max-w-sm pt-1">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Or try a sample
          </p>
          <div className="mx-auto grid max-w-[11rem] grid-cols-1 gap-3">
            {STUDIO_SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                disabled={isProcessing}
                onClick={async () => {
                  try {
                    await onSample(sample);
                  } catch (e) {
                    window.alert(
                      e instanceof Error ? e.message : "Sample failed to load"
                    );
                  }
                }}
                className="group overflow-hidden rounded-xl border border-border bg-surface text-left transition hover:border-sage disabled:opacity-60"
              >
                <div className="relative aspect-[4/5] bg-surface-warm">
                  <Image
                    src={sample.src}
                    alt={sample.description}
                    fill
                    className="object-cover transition group-hover:scale-[1.02]"
                    sizes="180px"
                  />
                </div>
                <div className="p-2.5">
                  <p className="text-sm font-medium text-forest">{sample.label}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {sample.credit}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export { fetchSampleAsFile };
