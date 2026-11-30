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
import type { StudioMode } from "@/lib/editor/types";
import { POSTER_TEMPLATES } from "@/constants/templates";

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

const MODES: { id: StudioMode; label: string }[] = [
  { id: "text-behind", label: "Text Behind" },
  { id: "pop-out", label: "Pop-Out" },
  { id: "poster", label: "Poster" },
];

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
  } = useScene();

  useEffect(() => {
    const mode = searchParams.get("mode") as StudioMode | null;
    if (mode && MODES.some((m) => m.id === mode)) {
      setMode(mode);
    }
  }, [searchParams, setMode]);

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
    const poster = POSTER_TEMPLATES.find((t) => t.id === state.posterTemplateId);

    const dataUrl = await composeScene({
      canvas: canvasRef.current,
      backgroundSrc: state.selectedImage,
      foregroundSrc: state.removedBgImageUrl,
      textSets: state.mode === "text-behind" ? state.textSets : [],
      drawMidground: (ctx, width, height) => {
        if (state.mode === "poster" && poster) {
          ctx.fillStyle = poster.background;
          ctx.globalAlpha = 0.55;
          ctx.fillRect(0, 0, width, height);
          ctx.globalAlpha = 1;
        }
        if (state.mode === "pop-out") {
          const w = state.popOutPreset === "phone" ? width * 0.42 : width * 0.58;
          const h = state.popOutPreset === "phone" ? height * 0.58 : height * 0.48;
          const x = (width - w) / 2;
          const y = height * 0.28;
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(
            x - 8,
            y - 8,
            w + 16,
            h + (state.popOutPreset === "polaroid" ? 48 : 16)
          );
        }
      },
      drawOverlay: (ctx, width, height) => {
        if (state.mode === "poster" && poster) {
          ctx.fillStyle = poster.accent;
          ctx.font = `800 ${Math.round(width * 0.08)}px Syne, sans-serif`;
          ctx.textAlign = "center";
          ctx.fillText(poster.headline, width / 2, height * 0.88);
          ctx.fillStyle = "rgba(255,255,255,0.85)";
          ctx.font = `600 ${Math.round(width * 0.025)}px Figtree, sans-serif`;
          ctx.fillText(poster.subhead, width / 2, height * 0.93);
        }
      },
    });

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
            {MODES.map((mode) => (
              <button
                key={mode.id}
                type="button"
                className="ff-mode-tab"
                data-active={state.mode === mode.id}
                onClick={() => setMode(mode.id)}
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

      <div className="grid flex-1 gap-6 p-5 md:grid-cols-2 md:px-8">
        <div className="space-y-4">
          <canvas ref={canvasRef} className="hidden" />
          <CanvasPreview />
          {!currentUser.paid && (
            <p className="text-xs text-muted-foreground">
              {Math.max(0, 2 - currentUser.images_generated)} free generations left
            </p>
          )}
        </div>
        <div>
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
