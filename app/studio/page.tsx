"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useUser } from "@/hooks/useUser";
import { useSessionContext, useSupabaseClient } from "@supabase/auth-helpers-react";
import Authenticate from "@/components/authenticate";
import { Button } from "@/components/ui/button";
import { ModeToggle } from "@/components/mode-toggle";
import PayDialog from "@/components/pay-dialog";
import { Profile } from "@/types";
import { SceneProvider, useScene } from "@/lib/editor/scene-context";
import CanvasPreview from "@/components/studio/canvas-preview";
import {
  TextBehindPanel,
  PopOutPanel,
  PosterPanel,
} from "@/components/studio/mode-panels";
import { composeScene, triggerDownload } from "@/lib/editor/compose";
import { composePopOut } from "@/lib/editor/popout-compose";
import { composePoster } from "@/lib/editor/poster-compose";
import type { StudioMode } from "@/lib/editor/types";
import { POSTER_TEMPLATES } from "@/constants/templates";
import {
  TEXT_BEHIND_PRESETS,
  presetToTextSets,
} from "@/constants/text-behind-presets";

const isLocalEditor = process.env.NEXT_PUBLIC_LOCAL_EDITOR === "true";

const localUser: Profile = {
  id: "local",
  username: "local",
  full_name: "Local User",
  avatar_url: "",
  images_generated: 0,
  paid: true,
  subscription_id: "",
};

const PRIMARY_MODE = {
  id: "text-behind" as StudioMode,
  label: "Text Behind",
};

const SECONDARY_MODES: { id: StudioMode; label: string }[] = [
  { id: "pop-out", label: "Pop-Out" },
  { id: "poster", label: "Poster" },
];

const ALL_MODES = [PRIMARY_MODE, ...SECONDARY_MODES];

function StudioWorkspace({
  currentUser,
  userEmail,
}: {
  currentUser: Profile;
  userEmail?: string;
}) {
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [payOpen, setPayOpen] = useState(false);
  const {
    state,
    setMode,
    processFile,
    undo,
    redo,
    canUndo,
    canRedo,
    isProcessing,
    applyTextBehindPreset,
  } = useScene();

  const modeParam = searchParams.get("mode");
  const presetParam = searchParams.get("preset");

  useEffect(() => {
    const mode = modeParam as StudioMode | null;
    if (mode && ALL_MODES.some((m) => m.id === mode)) {
      setMode(mode);
    }
  }, [modeParam, setMode]);

  useEffect(() => {
    if (!presetParam) return;
    const preset = TEXT_BEHIND_PRESETS.find((p) => p.id === presetParam);
    if (!preset) return;
    setMode("text-behind");
    applyTextBehindPreset(preset.id, presetToTextSets(preset));
  }, [presetParam, setMode, applyTextBehindPreset]);

  const handleUpload = () => {
    if (currentUser.paid || currentUser.images_generated < 2 || isLocalEditor) {
      fileInputRef.current?.click();
      return;
    }
    setPayOpen(true);
  };

  const onFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    await processFile(file);
  };

  const exportImage = async () => {
    if (!canvasRef.current || !state.selectedImage || !state.isImageSetupDone) return;

    let dataUrl: string;

    if (state.mode === "pop-out") {
      if (!state.removedBgImageUrl) return;
      dataUrl = await composePopOut({
        canvas: canvasRef.current,
        originalSrc: state.selectedImage,
        cutoutSrc: state.removedBgImageUrl,
        preset: state.popOutPreset,
        polaroidVariant: state.polaroidVariant,
        controls: state.popOutControls,
        mimeType: "image/png",
      });
    } else if (state.mode === "poster") {
      const poster =
        POSTER_TEMPLATES.find((t) => t.id === state.posterTemplateId) ||
        POSTER_TEMPLATES[0];
      dataUrl = await composePoster({
        canvas: canvasRef.current,
        originalSrc: state.selectedImage,
        cutoutSrc: state.removedBgImageUrl,
        template: poster,
      });
    } else {
      // Text Behind — preserve original compose order and behaviour.
      dataUrl = await composeScene({
        canvas: canvasRef.current,
        backgroundSrc: state.selectedImage,
        foregroundSrc: state.removedBgImageUrl,
        textSets: state.textSets,
      });
    }

    triggerDownload(dataUrl, `fayframe-${state.mode}.png`);
  };

  return (
    <div className="ff-studio-shell">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 md:px-8">
        <div className="flex items-center gap-4">
          <Link href="/" className="ff-brand text-base">
            <span className="ff-brand-mark" aria-hidden />
            Fayframe
          </Link>
          <div className="ff-mode-tabs">
            <button
              type="button"
              className="ff-mode-tab"
              data-active={state.mode === PRIMARY_MODE.id}
              data-primary="true"
              onClick={() => setMode(PRIMARY_MODE.id)}
            >
              {PRIMARY_MODE.label}
            </button>
            {SECONDARY_MODES.map((mode) => (
              <button
                key={mode.id}
                type="button"
                className="ff-mode-tab"
                data-active={state.mode === mode.id}
                data-primary="false"
                onClick={() => setMode(mode.id)}
                title="Secondary tool"
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp"
            className="hidden"
            onChange={onFileChange}
          />
          <Button variant="outline" size="sm" onClick={undo} disabled={!canUndo}>
            Undo
          </Button>
          <Button variant="outline" size="sm" onClick={redo} disabled={!canRedo}>
            Redo
          </Button>
          <Button onClick={handleUpload} disabled={isProcessing}>
            Upload image
          </Button>
          <Button
            variant="secondary"
            onClick={exportImage}
            disabled={!state.isImageSetupDone}
          >
            Export
          </Button>
          <ModeToggle />
          <Button variant="ghost" size="sm" onClick={() => setPayOpen(true)}>
            {currentUser.paid ? "Plan" : "Upgrade"}
          </Button>
        </div>
      </header>

      <div className="grid flex-1 gap-6 p-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)] md:px-8">
        <div className="space-y-4">
          <canvas ref={canvasRef} className="hidden" />
          <CanvasPreview />
          {!currentUser.paid && (
            <p className="text-xs text-muted-foreground">
              {Math.max(0, 2 - currentUser.images_generated)} free generations left
            </p>
          )}
        </div>
        <div className="min-w-0">
          {state.mode === "text-behind" && (
            <TextBehindPanel userId={currentUser.id} />
          )}
          {state.mode === "pop-out" && <PopOutPanel />}
          {state.mode === "poster" && <PosterPanel />}
        </div>
      </div>

      {!isLocalEditor && (
        <PayDialog
          userDetails={currentUser as Profile}
          userEmail={userEmail || ""}
          isOpen={payOpen}
          onClose={() => setPayOpen(false)}
        />
      )}
    </div>
  );
}

function StudioGate() {
  const { user } = useUser();
  const { session } = useSessionContext();
  const supabaseClient = useSupabaseClient();
  const [currentUser, setCurrentUser] = useState<Profile | undefined>(
    isLocalEditor ? localUser : undefined
  );

  useEffect(() => {
    if (isLocalEditor || !user?.id) return;
    const load = async () => {
      const { data } = await supabaseClient
        .from("profiles")
        .select("*")
        .eq("id", user.id);
      if (data?.[0]) setCurrentUser(data[0] as Profile);
    };
    load();
  }, [user, supabaseClient]);

  const canUse =
    isLocalEditor || Boolean(user && session?.user && currentUser);

  if (!canUse || !currentUser) {
    return <Authenticate />;
  }

  return (
    <SceneProvider>
      <Suspense fallback={<div className="p-10 text-sm">Loading studio…</div>}>
        <StudioWorkspace
          currentUser={currentUser}
          userEmail={user?.user_metadata?.email}
        />
      </Suspense>
    </SceneProvider>
  );
}

export default function StudioPage() {
  return <StudioGate />;
}
