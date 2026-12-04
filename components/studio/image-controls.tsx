"use client";

import { Button } from "@/components/ui/button";
import { useScene } from "@/lib/editor/scene-context";
import type { ImageFilterId } from "@/lib/editor/types";
import { cn } from "@/lib/utils";

function TouchSlider({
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
  const display = Number.isInteger(step) ? String(value) : value.toFixed(2);
  return (
    <label className="grid gap-2 text-sm">
      <span className="flex justify-between text-muted-foreground">
        <span>{label}</span>
        <span className="tabular-nums text-foreground">{display}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="ff-touch-range w-full"
      />
    </label>
  );
}

export default function ImageControls({
  className,
  compactActions = false,
}: {
  className?: string;
  compactActions?: boolean;
}) {
  const { state, updateViewport, resetViewport, setShowBefore } = useScene();
  const vp = state.imageViewport;
  const { showBefore } = state;

  if (!state.isImageSetupDone) return null;

  return (
    <div className={cn("space-y-4", className)}>
      <div className={cn("flex flex-wrap gap-2", compactActions && "gap-2")}>
        <Button
          type="button"
          className="min-h-11"
          variant={showBefore ? "default" : "outline"}
          onClick={() => setShowBefore(!showBefore)}
        >
          {showBefore ? "Show after" : "Before / after"}
        </Button>
        <Button
          type="button"
          className="min-h-11"
          variant="outline"
          onClick={resetViewport}
        >
          Reset view
        </Button>
        <Button
          type="button"
          className="min-h-11"
          variant="outline"
          onClick={() => updateViewport({ flipH: !vp.flipH })}
        >
          Flip H
        </Button>
        <Button
          type="button"
          className="min-h-11"
          variant="outline"
          onClick={() => updateViewport({ flipV: !vp.flipV })}
        >
          Flip V
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <TouchSlider
          label="Zoom"
          value={vp.zoom}
          min={1}
          max={3}
          step={0.05}
          onChange={(zoom) => updateViewport({ zoom })}
        />
        <TouchSlider
          label="Rotate"
          value={vp.rotation || 0}
          min={-180}
          max={180}
          step={1}
          onChange={(rotation) => updateViewport({ rotation })}
        />
        <TouchSlider
          label="Pan X"
          value={vp.offsetX}
          min={-40}
          max={40}
          step={1}
          onChange={(offsetX) => updateViewport({ offsetX })}
        />
        <TouchSlider
          label="Pan Y"
          value={vp.offsetY}
          min={-40}
          max={40}
          step={1}
          onChange={(offsetY) => updateViewport({ offsetY })}
        />
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          Crop
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <TouchSlider
            label="Top"
            value={vp.cropTop}
            min={0}
            max={0.3}
            step={0.01}
            onChange={(cropTop) => updateViewport({ cropTop })}
          />
          <TouchSlider
            label="Bottom"
            value={vp.cropBottom}
            min={0}
            max={0.3}
            step={0.01}
            onChange={(cropBottom) => updateViewport({ cropBottom })}
          />
          <TouchSlider
            label="Left"
            value={vp.cropLeft}
            min={0}
            max={0.3}
            step={0.01}
            onChange={(cropLeft) => updateViewport({ cropLeft })}
          />
          <TouchSlider
            label="Right"
            value={vp.cropRight}
            min={0}
            max={0.3}
            step={0.01}
            onChange={(cropRight) => updateViewport({ cropRight })}
          />
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          Adjust
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <TouchSlider
            label="Brightness"
            value={vp.brightness}
            min={40}
            max={160}
            step={1}
            onChange={(brightness) => updateViewport({ brightness })}
          />
          <TouchSlider
            label="Contrast"
            value={vp.contrast}
            min={40}
            max={160}
            step={1}
            onChange={(contrast) => updateViewport({ contrast })}
          />
          <TouchSlider
            label="Saturation"
            value={vp.saturation}
            min={0}
            max={200}
            step={1}
            onChange={(saturation) => updateViewport({ saturation })}
          />
          <label className="grid gap-2 text-sm">
            <span className="text-muted-foreground">Filter</span>
            <select
              className="min-h-11 rounded-md border border-border bg-background px-3 text-sm"
              value={vp.filter || "none"}
              onChange={(e) =>
                updateViewport({ filter: e.target.value as ImageFilterId })
              }
            >
              <option value="none">None</option>
              <option value="grayscale">Grayscale</option>
              <option value="sepia">Sepia</option>
              <option value="warm">Warm</option>
              <option value="cool">Cool</option>
            </select>
          </label>
        </div>
      </div>
    </div>
  );
}
