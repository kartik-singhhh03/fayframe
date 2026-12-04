"use client";

import { useState } from "react";
import { PlusIcon } from "@radix-ui/react-icons";
import { Accordion } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import TextCustomizer from "@/components/editor/text-customizer";
import ImageControls from "@/components/studio/image-controls";
import { useScene } from "@/lib/editor/scene-context";
import {
  TEXT_BEHIND_PRESETS,
  presetToTextSets,
} from "@/constants/text-behind-presets";
import { cn } from "@/lib/utils";

export type InspectorTab = "style" | "text" | "image" | "layers" | "more";

const TABS: { id: InspectorTab; label: string }[] = [
  { id: "style", label: "Style" },
  { id: "text", label: "Text" },
  { id: "image", label: "Image" },
  { id: "layers", label: "Layers" },
  { id: "more", label: "More" },
];

function PresetGrid({ isPro }: { isPro: boolean }) {
  const { state, applyTextBehindPreset } = useScene();
  return (
    <div className="grid grid-cols-2 gap-3">
      {TEXT_BEHIND_PRESETS.map((preset) => {
        const locked = !preset.free && !isPro;
        const active = state.activePresetId === preset.id;
        return (
          <button
            key={preset.id}
            type="button"
            disabled={locked}
            onClick={() =>
              applyTextBehindPreset(preset.id, presetToTextSets(preset))
            }
            className={cn(
              "min-h-[5.5rem] rounded-xl border bg-surface p-3 text-left transition hover:border-sage disabled:cursor-not-allowed disabled:opacity-55",
              active
                ? "border-forest bg-surface-sage ring-1 ring-forest/30"
                : "border-border"
            )}
          >
            <div
              className="mb-2.5 h-12 rounded-lg"
              style={{
                background: `linear-gradient(135deg, ${preset.swatch[1]}, ${preset.swatch[0]})`,
              }}
            />
            <p className="text-sm font-medium leading-tight text-forest">
              {preset.name}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {preset.free ? "Free" : "Pro"}
            </p>
          </button>
        );
      })}
    </div>
  );
}

function LayersSection({
  userId,
  showCustomizer = true,
}: {
  userId: string;
  showCustomizer?: boolean;
}) {
  const {
    state,
    updateTextSet,
    removeTextSet,
    duplicateTextSet,
    reorderTextSet,
  } = useScene();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {state.textSets.map((textSet) => (
          <div
            key={`order-${textSet.id}`}
            className="flex min-h-11 items-center gap-1 rounded-lg border border-border bg-background px-2"
          >
            <span className="max-w-[9rem] truncate text-sm">{textSet.text}</span>
            <Button
              size="icon"
              variant="ghost"
              className="h-10 w-10"
              aria-label="Move layer down"
              onClick={() => reorderTextSet(textSet.id, "down")}
            >
              ↓
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-10 w-10"
              aria-label="Move layer up"
              onClick={() => reorderTextSet(textSet.id, "up")}
            >
              ↑
            </Button>
          </div>
        ))}
      </div>
      {showCustomizer && (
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
      )}
      {state.textSets.length === 0 && (
        <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          Add a text layer or pick a style preset to get started.
        </p>
      )}
    </div>
  );
}

function TextSection({ userId }: { userId: string }) {
  const { state, addTextSet, updateTextSet, removeTextSet, duplicateTextSet } =
    useScene();

  return (
    <div className="space-y-4">
      <Button
        variant="secondary"
        className="min-h-11 w-full"
        onClick={addTextSet}
      >
        <PlusIcon className="mr-2" /> Add text layer
      </Button>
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
      {state.textSets.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No text layers yet. Add one or apply a style preset.
        </p>
      )}
    </div>
  );
}

export function InspectorContent({
  tab,
  userId,
  isPro,
}: {
  tab: InspectorTab;
  userId: string;
  isPro: boolean;
}) {
  switch (tab) {
    case "style":
      return (
        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-forest">Style presets</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Presets load editable text layers — fonts, spacing, and effects
              stay adjustable.
            </p>
          </div>
          <PresetGrid isPro={isPro} />
        </div>
      );
    case "text":
      return <TextSection userId={userId} />;
    case "image":
      return <ImageControls />;
    case "layers":
      return <LayersSection userId={userId} />;
    case "more":
      return (
        <div className="space-y-4 text-sm text-muted-foreground">
          <div>
            <h3 className="font-semibold text-forest">Tips</h3>
            <p className="mt-2">
              Use <strong className="text-foreground">Before / after</strong>{" "}
              under Image to compare your original photo with the text-behind
              result.
            </p>
          </div>
          <p>
            Refine mask (Pro) lives in the action bar — brush erase/restore on
            the cutout before export.
          </p>
          <p>
            Projects autosave in this browser. Export downloads a file; nothing
            is uploaded for segmentation.
          </p>
        </div>
      );
    default:
      return null;
  }
}

/** Desktop sticky inspector with category tabs */
export default function InspectorPanel({
  userId,
  isPro,
  actions,
}: {
  userId: string;
  isPro: boolean;
  actions?: React.ReactNode;
}) {
  const [tab, setTab] = useState<InspectorTab>("style");

  return (
    <aside className="ff-inspector flex h-full min-h-0 w-full min-w-0 flex-col rounded-2xl border border-border bg-surface shadow-sm">
      <div className="shrink-0 border-b border-border px-5 pt-5">
        <h2 className="text-xl font-semibold text-forest">Editor</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Typography behind your subject
        </p>
        <div
          role="tablist"
          aria-label="Editing categories"
          className="mt-4 flex flex-wrap gap-2 pb-4"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "min-h-10 rounded-full px-3.5 text-sm font-medium transition",
                tab === t.id
                  ? "bg-forest text-primary-foreground shadow-sm"
                  : "bg-surface-sage text-sage-dark hover:text-forest"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-5 py-3.5">
          {actions}
        </div>
      )}
      <ScrollArea className="min-h-0 flex-1">
        <div className="px-5 py-5">
          <InspectorContent tab={tab} userId={userId} isPro={isPro} />
        </div>
      </ScrollArea>
    </aside>
  );
}

export { TABS as INSPECTOR_TABS };
