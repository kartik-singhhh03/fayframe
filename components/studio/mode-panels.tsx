"use client";

import { Button } from "@/components/ui/button";
import { Accordion } from "@/components/ui/accordion";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PlusIcon } from "@radix-ui/react-icons";
import TextCustomizer from "@/components/editor/text-customizer";
import { useScene } from "@/lib/editor/scene-context";
import { POP_OUT_TEMPLATES } from "@/lib/editor/popout-templates";
import { POSTER_TEMPLATES } from "@/constants/templates";

export function TextBehindPanel({ userId }: { userId: string }) {
  const { state, addTextSet, updateTextSet, removeTextSet, duplicateTextSet } =
    useScene();

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-semibold">Text Behind</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Typography sits between the original photo and your subject cutout.
          Switching modes keeps this cutout — no re-upload needed.
        </p>
      </div>
      <Button variant="secondary" onClick={addTextSet}>
        <PlusIcon className="mr-2" /> Add text set
      </Button>
      {state.textSets.length === 0 && (
        <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          Add a text set, then tune font, colour, position, and 3D tilt.
        </p>
      )}
      <ScrollArea className="h-[calc(100vh-18rem)] pr-2">
        <Accordion type="single" collapsible className="w-full">
          {state.textSets.map((textSet) => (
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
  const { state, setPopOutPreset } = useScene();

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">Pop-Out Studio</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Polaroid Pop is the reference quality target — the subject shares one
          contain-fit with the framed photo and only breaks over the top edge.
        </p>
      </div>
      <div className="grid gap-3">
        {Object.values(POP_OUT_TEMPLATES).map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => setPopOutPreset(preset.id)}
            className="rounded-xl border border-border p-4 text-left transition hover:border-[color:var(--ff-ember)]"
            style={
              state.popOutPreset === preset.id
                ? { borderColor: "var(--ff-ember)" }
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
          A small set of high-quality templates. Your cutout stays aligned on
          top of the poster art.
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
