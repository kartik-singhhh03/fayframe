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
import { TextBehindPanel } from "@/components/studio/mode-panels";
import {
  TEXT_BEHIND_PRESETS,
  presetToTextSets,
} from "@/constants/text-behind-presets";
import { FEATURES, isFeatureEnabled } from "@/lib/config/features";
import {
  EXPORT_FORMATS,
  EXPORT_SIZES,
  downloadExport,
  exportTextBehind,
  type ExportFormat,
  type ExportSize,
} from "@/lib/editor/export";

const isLocalEditor = process.env.NEXT_PUBLIC_LOCAL_EDITOR === "true";

const guestUser: Profile = {
  id: "guest",
  username: "guest",
  full_name: "Guest",
  avatar_url: "",
  images_generated: 0,
  paid: false,
  subscription_id: "",
};

const localUser: Profile = {
  id: "local",
  username: "local",
  full_name: "Local User",
  avatar_url: "",
  images_generated: 0,
  paid: true,
  subscription_id: "",
};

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
  const [exportSizeId, setExportSizeId] = useState("original");
  const [exportFormat, setExportFormat] = useState<ExportFormat>("image/png");
  const [exporting, setExporting] = useState(false);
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

  const presetParam = searchParams.get("preset");

  useEffect(() => {
    // MVP: always Text Behind.
    setMode("text-behind");
  }, [setMode]);

  useEffect(() => {
    if (!presetParam) return;
    const preset = TEXT_BEHIND_PRESETS.find((p) => p.id === presetParam);
    if (!preset) return;
    applyTextBehindPreset(preset.id, presetToTextSets(preset));
  }, [presetParam, applyTextBehindPreset]);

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
    if (!canvasRef.current || !state.selectedImage || !state.isImageSetupDone) {
      return;
    }
    setExporting(true);
    try {
      const size =
        EXPORT_SIZES.find((s) => s.id === exportSizeId) || EXPORT_SIZES[4];
      const { dataUrl, filename } = await exportTextBehind({
        canvas: canvasRef.current,
        backgroundSrc: state.selectedImage,
        foregroundSrc: state.removedBgImageUrl,
        textSets: state.textSets,
        size: size as ExportSize,
        format: exportFormat,
        viewport: state.imageViewport,
      });
      downloadExport(dataUrl, filename);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="ff-studio-shell overflow-x-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5 md:px-8 md:py-4">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <Link href="/" className="ff-brand shrink-0 text-base">
            <span className="ff-brand-mark" aria-hidden />
            Fayframe
          </Link>
          <p className="hidden text-sm text-muted-foreground sm:block">
            Text Behind Image editor
          </p>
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
            {isProcessing ? "Processing…" : "Upload photo"}
          </Button>
          <ModeToggle />
          <Button variant="ghost" size="sm" onClick={() => setPayOpen(true)}>
            {currentUser.paid ? "Plan" : currentUser.id === "guest" ? "Sign in" : "Upgrade"}
          </Button>
        </div>
      </header>

      <div className="grid flex-1 gap-4 p-4 sm:gap-6 sm:p-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)] md:px-8">
        <div className="min-w-0 space-y-4">
          <canvas ref={canvasRef} className="hidden" />
          <CanvasPreview />
          <div className="ff-export-bar flex flex-wrap items-end gap-3 rounded-xl border border-border p-3">
            <label className="grid min-w-[8rem] flex-1 gap-1 text-xs">
              <span className="text-muted-foreground">Export size</span>
              <select
                className="rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                value={exportSizeId}
                onChange={(e) => setExportSizeId(e.target.value)}
              >
                {EXPORT_SIZES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid min-w-[5rem] gap-1 text-xs">
              <span className="text-muted-foreground">Format</span>
              <select
                className="rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                value={exportFormat}
                onChange={(e) =>
                  setExportFormat(e.target.value as ExportFormat)
                }
              >
                {EXPORT_FORMATS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
            <Button
              variant="secondary"
              className="w-full sm:w-auto"
              onClick={exportImage}
              disabled={!state.isImageSetupDone || exporting}
            >
              {exporting ? "Exporting…" : "Download"}
            </Button>
          </div>
          {!currentUser.paid && (
            <p className="text-xs text-muted-foreground">
              {Math.max(0, 2 - currentUser.images_generated)} free generations
              left
              {currentUser.id === "guest"
                ? " · Sign in to sync your account"
                : ""}
            </p>
          )}
        </div>
        <div className="min-w-0 pb-20 lg:pb-0">
          <TextBehindPanel userId={currentUser.id} />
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

function DisabledToolNotice({ tool }: { tool: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <p className="ff-display text-2xl">{tool} is not part of the MVP launch</p>
      <p className="max-w-md text-sm text-muted-foreground">
        Fayframe currently ships Text Behind Image only. Other creative tools
        stay in the codebase for a later release.
      </p>
      <Button asChild>
        <Link href="/studio">Open Text Behind editor</Link>
      </Button>
    </div>
  );
}

function StudioGate() {
  const searchParams = useSearchParams();
  const modeParam = searchParams.get("mode");
  const { user } = useUser();
  const { session } = useSessionContext();
  const supabaseClient = useSupabaseClient();
  const [currentUser, setCurrentUser] = useState<Profile | undefined>(
    isLocalEditor ? localUser : guestUser
  );
  const [showAuth, setShowAuth] = useState(false);

  useEffect(() => {
    if (modeParam === "pop-out" && !isFeatureEnabled("popOut")) return;
    if (modeParam === "poster" && !isFeatureEnabled("posterStudio")) return;
  }, [modeParam]);

  useEffect(() => {
    if (isLocalEditor) {
      setCurrentUser(localUser);
      return;
    }
    if (!user?.id) {
      setCurrentUser(guestUser);
      return;
    }
    const load = async () => {
      const { data } = await supabaseClient
        .from("profiles")
        .select("*")
        .eq("id", user.id);
      if (data?.[0]) setCurrentUser(data[0] as Profile);
    };
    load();
  }, [user, supabaseClient]);

  if (modeParam === "pop-out" && !FEATURES.popOut) {
    return <DisabledToolNotice tool="Pop-Out Studio" />;
  }
  if (modeParam === "poster" && !FEATURES.posterStudio) {
    return <DisabledToolNotice tool="Poster Studio" />;
  }

  if (showAuth && !isLocalEditor && !(user && session?.user)) {
    return (
      <div className="relative">
        <Authenticate />
        <div className="fixed bottom-6 left-0 right-0 flex justify-center">
          <Button variant="secondary" onClick={() => setShowAuth(false)}>
            Continue as guest
          </Button>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <div className="p-10 text-sm">Loading editor…</div>;
  }

  return (
    <SceneProvider>
      <Suspense fallback={<div className="p-10 text-sm">Loading studio…</div>}>
        <StudioWorkspace
          currentUser={currentUser}
          userEmail={user?.user_metadata?.email}
        />
      </Suspense>
      {!isLocalEditor && currentUser.id === "guest" && (
        <div className="fixed bottom-4 right-4 z-30">
          <Button size="sm" variant="outline" onClick={() => setShowAuth(true)}>
            Sign in with Google
          </Button>
        </div>
      )}
    </SceneProvider>
  );
}

export default function StudioPage() {
  return (
    <Suspense fallback={<div className="p-10 text-sm">Loading studio…</div>}>
      <StudioGate />
    </Suspense>
  );
}
