"use client";

import { Button } from "@/components/ui/button";
import { Accordion } from "@/components/ui/accordion";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PlusIcon } from "@radix-ui/react-icons";
import TextCustomizer from "@/components/editor/text-customizer";
import { useScene } from "@/lib/editor/scene-context";
import { POP_OUT_TEMPLATES } from "@/lib/editor/popout-templates";
import { POSTER_TEMPLATES } from "@/constants/templates";
import {
  TEXT_BEHIND_PRESETS,
  presetToTextSets,
} from "@/constants/text-behind-presets";
import { POLAROID_VARIANTS } from "@/lib/editor/scenes/polaroid";
import { POLAROID_BACKGROUNDS } from "@/lib/editor/scenes/polaroid-backgrounds";
import type { BreakoutMode } from "@/lib/editor/scene-graph/types";

const BREAKOUT_OPTIONS: { id: BreakoutMode; label: string }[] = [
  { id: "top", label: "Top" },
  { id: "bottom", label: "Bottom" },
  { id: "left", label: "Left" },
  { id: "right", label: "Right" },
  { id: "top-sides", label: "Top + sides" },
  { id: "bottom-sides", label: "Bottom + sides" },
  { id: "all-sides", label: "All edges" },
];

function ControlRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

export function TextBehindPanel({
  userId,
  isPro = false,
}: {
  userId: string;
  isPro?: boolean;
}) {
  const {
    state,
    addTextSet,
    updateTextSet,
    removeTextSet,
    duplicateTextSet,
    reorderTextSet,
    applyTextBehindPreset,
  } = useScene();

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-semibold">Text Behind</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Upload a photo, pick a style, then edit typography that sits behind
          your subject.
        </p>
      </div>

      <div>
        <p className="mb-2 text-xs uppercase tracking-[0.16em] text-muted-foreground">
          Style presets
        </p>
        <div className="grid grid-cols-2 gap-2">
          {TEXT_BEHIND_PRESETS.map((preset) => {
            const locked = !preset.free && !isPro;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={locked}
                onClick={() =>
                  applyTextBehindPreset(preset.id, presetToTextSets(preset))
                }
                className="rounded-xl border border-border bg-surface p-2 text-left transition hover:border-sage disabled:cursor-not-allowed disabled:opacity-55"
              style={
                state.activePresetId === preset.id
                  ? { borderColor: "var(--forest)", background: "var(--surface-sage)" }
                  : undefined
              }
              >
                <div
                  className="mb-2 h-10 rounded-lg"
                  style={{
                    background: `linear-gradient(135deg, ${preset.swatch[1]}, ${preset.swatch[0]})`,
                  }}
                />
                <p className="text-xs font-medium leading-tight">{preset.name}</p>
                <p className="text-[10px] text-muted-foreground">
                  {preset.free ? "Free" : "Pro"}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <Button variant="secondary" onClick={addTextSet}>
        <PlusIcon className="mr-2" /> Add text layer
      </Button>
      {state.textSets.length === 0 && (
        <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          Choose a preset or add a text layer, then tune font, colour, depth and
          effects.
        </p>
      )}
      <ScrollArea className="h-[min(52vh,calc(100vh-22rem))] pr-2 lg:h-[calc(100vh-26rem)]">
        <div className="mb-2 flex flex-wrap gap-2">
          {state.textSets.map((textSet) => (
            <div key={`order-${textSet.id}`} className="flex items-center gap-1 text-xs">
              <span className="max-w-[6rem] truncate text-muted-foreground">
                {textSet.text}
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => reorderTextSet(textSet.id, "down")}
              >
                ↓
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => reorderTextSet(textSet.id, "up")}
              >
                ↑
              </Button>
            </div>
          ))}
        </div>
        <Accordion type="single" collapsible className="w-full">
          {state.textSets
            .slice()
            .sort((a, b) => (a.zIndex || a.id) - (b.zIndex || b.id))
            .map((textSet) => (
              <TextCustomizer
                key={textSet.id}
                textSet={textSet}
                handleAttributeChange={updateTextSet}
                removeTextSet={removeTextSet}
                duplicateTextSet={duplicateTextSet}
                userId={userId}
              />
            ))}
        </Accordion>
      </ScrollArea>
    </div>
  );
}

export function PopOutPanel() {
  const {
    state,
    setPopOutPreset,
    setPolaroidVariant,
    updatePopOutControls,
  } = useScene();
  const c = state.popOutControls;
  const activeVariant = POLAROID_VARIANTS.find(
    (v) => v.id === state.polaroidVariant
  );

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Pop-Out Studio</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Polaroid is the quality gate — scene-graph compositions with real
          breakout, paper depth, and matched preview/export.
        </p>
      </div>

      <div className="grid gap-2">
        <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
          Polaroid scenes
        </p>
        {POLAROID_VARIANTS.map((variant) => (
          <button
            key={variant.id}
            type="button"
            onClick={() => setPolaroidVariant(variant.id)}
            className="rounded-xl border border-border p-3 text-left transition hover:border-sage"
            style={
              state.popOutPreset === "polaroid" &&
              state.polaroidVariant === variant.id
                ? { borderColor: "var(--forest)" }
                : undefined
            }
          >
            <p className="font-medium">{variant.name}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {variant.description}
            </p>
          </button>
        ))}
      </div>

      <div className="grid gap-2">
        <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
          Other modes (legacy until rebuilt)
        </p>
        {Object.values(POP_OUT_TEMPLATES)
          .filter((p) => p.id !== "polaroid")
          .map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => setPopOutPreset(preset.id)}
              className="rounded-xl border border-border p-3 text-left opacity-80 transition hover:border-sage"
              style={
                state.popOutPreset === preset.id
                  ? { borderColor: "var(--forest)", opacity: 1 }
                  : undefined
              }
            >
              <p className="font-medium">{preset.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {preset.description}
              </p>
            </button>
          ))}
      </div>

      {state.popOutPreset === "polaroid" && (
        <div className="space-y-3 rounded-xl border border-border p-4">
          <p className="text-sm font-medium">Scene controls</p>

          <ControlRow label={`Subject scale (${c.subjectScale.toFixed(2)})`}>
            <input
              type="range"
              min={0.7}
              max={1.4}
              step={0.01}
              value={c.subjectScale}
              onChange={(e) =>
                updatePopOutControls({ subjectScale: Number(e.target.value) })
              }
              className="w-full"
            />
          </ControlRow>

          <ControlRow label={`Subject X (${c.subjectOffsetX.toFixed(2)})`}>
            <input
              type="range"
              min={-0.25}
              max={0.25}
              step={0.01}
              value={c.subjectOffsetX}
              onChange={(e) =>
                updatePopOutControls({
                  subjectOffsetX: Number(e.target.value),
                })
              }
              className="w-full"
            />
          </ControlRow>

          <ControlRow label={`Subject Y (${c.subjectOffsetY.toFixed(2)})`}>
            <input
              type="range"
              min={-0.25}
              max={0.25}
              step={0.01}
              value={c.subjectOffsetY}
              onChange={(e) =>
                updatePopOutControls({
                  subjectOffsetY: Number(e.target.value),
                })
              }
              className="w-full"
            />
          </ControlRow>

          <ControlRow label={`Frame scale (${c.frameScale.toFixed(2)})`}>
            <input
              type="range"
              min={0.65}
              max={1.25}
              step={0.01}
              value={c.frameScale}
              onChange={(e) =>
                updatePopOutControls({ frameScale: Number(e.target.value) })
              }
              className="w-full"
            />
          </ControlRow>

          <ControlRow label={`Frame angle (${c.frameAngle.toFixed(1)}°)`}>
            <input
              type="range"
              min={-20}
              max={20}
              step={0.5}
              value={c.frameAngle}
              onChange={(e) =>
                updatePopOutControls({ frameAngle: Number(e.target.value) })
              }
              className="w-full"
            />
          </ControlRow>

          <ControlRow label="Breakout direction">
            <select
              className="w-full rounded-md border border-border bg-background px-2 py-1.5"
              value={c.breakout}
              onChange={(e) =>
                updatePopOutControls({
                  breakout: e.target.value as BreakoutMode,
                })
              }
            >
              {BREAKOUT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </ControlRow>

          <ControlRow
            label={`Shadow intensity (${c.shadowIntensity.toFixed(2)})`}
          >
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={c.shadowIntensity}
              onChange={(e) =>
                updatePopOutControls({
                  shadowIntensity: Number(e.target.value),
                })
              }
              className="w-full"
            />
          </ControlRow>

          <ControlRow label={`Crop zoom (${c.cropZoom.toFixed(2)})`}>
            <input
              type="range"
              min={0.85}
              max={1.35}
              step={0.01}
              value={c.cropZoom}
              onChange={(e) =>
                updatePopOutControls({ cropZoom: Number(e.target.value) })
              }
              className="w-full"
            />
          </ControlRow>

          {state.polaroidVariant !== "held" && (
            <ControlRow label="Background">
              <select
                className="w-full rounded-md border border-border bg-background px-2 py-1.5"
                value={c.backgroundId}
                onChange={(e) =>
                  updatePopOutControls({ backgroundId: e.target.value })
                }
              >
                {POLAROID_BACKGROUNDS.map((bg) => (
                  <option key={bg.id} value={bg.id}>
                    {bg.name}
                  </option>
                ))}
              </select>
            </ControlRow>
          )}

          <ControlRow label="Caption (footer)">
            <input
              type="text"
              className="w-full rounded-md border border-border bg-background px-2 py-1.5"
              value={c.caption}
              placeholder="Optional Polaroid note"
              onChange={(e) =>
                updatePopOutControls({ caption: e.target.value })
              }
            />
          </ControlRow>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={c.autoBreakout !== false}
              onChange={(e) =>
                updatePopOutControls({ autoBreakout: e.target.checked })
              }
            />
            <span className="text-muted-foreground">
              Auto breakout from subject mask (recommended)
            </span>
          </label>

          {state.polaroidVariant === "held" && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-950/40 p-3 text-xs text-amber-100/90">
              Held requires a waist-up or full-body photo. Close headshots are
              blocked automatically so the frame never cuts through the face.
            </div>
          )}

          {activeVariant && (
            <div className="rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">Photo tips</p>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                {activeVariant.photoTips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
              {activeVariant.assetNotes.length > 0 && (
                <>
                  <p className="mt-2 font-medium text-foreground">Assets</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4">
                    {activeVariant.assetNotes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function PosterPanel() {
  const { state, setPosterTemplate } = useScene();

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">Poster Studio</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Current posters are still basic (photo + headline). Full art-directed
          rebuild follows Polaroid approval.
        </p>
      </div>
      <div className="grid gap-3">
        {POSTER_TEMPLATES.map((template) => (
          <button
            key={template.id}
            type="button"
            onClick={() => setPosterTemplate(template.id)}
            className="rounded-xl border border-border p-4 text-left"
            style={
              state.posterTemplateId === template.id
                ? { borderColor: template.accent }
                : undefined
            }
          >
            <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
              {template.category}
            </p>
            <p className="mt-1 font-medium">{template.name}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {template.headline} · {template.exportLabel}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
