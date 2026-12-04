"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Download,
  Layers,
  MoreHorizontal,
  Redo2,
  Type,
  Undo2,
  ImageIcon,
  Sparkles,
} from "lucide-react";
import { useUser } from "@/hooks/useUser";
import { useSessionContext, useSupabaseClient } from "@supabase/auth-helpers-react";
import Authenticate from "@/components/authenticate";
import { Button } from "@/components/ui/button";
import PayDialog from "@/components/pay-dialog";
import ToolSwitcher from "@/components/site/tool-switcher";
import BrandLogo from "@/components/site/brand-logo";
import BottomSheet from "@/components/ui/bottom-sheet";
import { Profile } from "@/types";
import { SceneProvider, useScene } from "@/lib/editor/scene-context";
import CanvasPreview from "@/components/studio/canvas-preview";
import EmptyCanvas, { fetchSampleAsFile } from "@/components/studio/empty-canvas";
import ExportModal from "@/components/studio/export-modal";
import MaskEditor from "@/components/studio/mask-editor";
import InspectorPanel, {
  InspectorContent,
  INSPECTOR_TABS,
  type InspectorTab,
} from "@/components/studio/inspector-panel";
import {
  TEXT_BEHIND_PRESETS,
  presetToTextSets,
} from "@/constants/text-behind-presets";
import { FEATURES, isFeatureEnabled } from "@/lib/config/features";
import { profileIsPro } from "@/lib/billing/features";
import type { ExportFormat } from "@/lib/editor/export";
import {
  clearActiveProject,
  loadActiveProject,
  saveActiveProject,
} from "@/lib/editor/project-store";
import type { SampleImage } from "@/lib/editor/samples";
import { cn } from "@/lib/utils";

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

const MOBILE_ICONS: Record<InspectorTab, React.ReactNode> = {
  style: <Sparkles className="h-5 w-5" />,
  text: <Type className="h-5 w-5" />,
  image: <ImageIcon className="h-5 w-5" />,
  layers: <Layers className="h-5 w-5" />,
  more: <MoreHorizontal className="h-5 w-5" />,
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
  const [exportOpen, setExportOpen] = useState(false);
  const [maskOpen, setMaskOpen] = useState(false);
  const [saveLabel, setSaveLabel] = useState("");
  const [mobileTab, setMobileTab] = useState<InspectorTab | null>(null);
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
    activeForegroundUrl,
    setRefinedCutout,
    setExportPrefs,
    hydrateScene,
    resetImage,
  } = useScene();

  const presetParam = searchParams.get("preset");
  const isPro = isLocalEditor || profileIsPro(currentUser);

  useEffect(() => {
    setMode("text-behind");
  }, [setMode]);

  useEffect(() => {
    let cancelled = false;
    loadActiveProject()
      .then((scene) => {
        if (!cancelled && scene?.selectedImage) {
          hydrateScene(scene);
          setSaveLabel("Restored local project");
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [hydrateScene]);

  useEffect(() => {
    if (!state.isImageSetupDone || !state.selectedImage) return;
    const timer = window.setTimeout(() => {
      saveActiveProject(state)
        .then(() => setSaveLabel("Saved locally"))
        .catch(() => setSaveLabel("Autosave failed"));
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [state]);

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
    try {
      await processFile(file);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Upload failed");
    } finally {
      event.target.value = "";
    }
  };

  const onSample = async (sample: SampleImage) => {
    if (!(currentUser.paid || currentUser.images_generated < 2 || isLocalEditor)) {
      setPayOpen(true);
      return;
    }
    const file = await fetchSampleAsFile(sample);
    await processFile(file);
  };

  const openRefine = () => {
    // Basic local erase/restore + edge tools are free (shared MaskEditor).
    setMaskOpen(true);
  };

  const fileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
      capture="environment"
      className="hidden"
      onChange={onFileChange}
    />
  );

  const inspectorActions = (
    <>
      <Button
        variant="default"
        className="min-h-11 min-w-[7.5rem] flex-1"
        onClick={() => setExportOpen(true)}
        disabled={!state.isImageSetupDone}
      >
        <Download className="mr-2 h-4 w-4" />
        Export
      </Button>
      <Button
        variant="outline"
        className="min-h-11"
        disabled={!state.removedBgImageUrl}
        onClick={openRefine}
      >
        Refine mask
      </Button>
      <Button
        variant="ghost"
        className="min-h-11 text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={async () => {
          await clearActiveProject();
          resetImage();
          setSaveLabel("Local project cleared");
        }}
      >
        Clear project
      </Button>
    </>
  );

  return (
    <div className="ff-studio-shell overflow-x-hidden">
      {fileInput}
      <canvas ref={canvasRef} className="hidden" aria-hidden />

      {/* —— Desktop / tablet header —— */}
      <header className="hidden items-center justify-between gap-3 border-b border-border px-4 py-3 md:flex lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/" className="ff-brand shrink-0 text-base">
            <BrandLogo variant="auto" size="sm" />
          </Link>
          <ToolSwitcher />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            variant="outline"
            className="min-h-11"
            onClick={undo}
            disabled={!canUndo}
            aria-label="Undo"
          >
            <Undo2 className="mr-2 h-4 w-4" />
            Undo
          </Button>
          <Button
            variant="outline"
            className="min-h-11"
            onClick={redo}
            disabled={!canRedo}
            aria-label="Redo"
          >
            <Redo2 className="mr-2 h-4 w-4" />
            Redo
          </Button>
          <Button
            className="min-h-11"
            onClick={handleUpload}
            disabled={isProcessing}
          >
            {isProcessing ? "Processing…" : "Upload photo"}
          </Button>
          <Button
            variant="ghost"
            className="min-h-11"
            onClick={() => setPayOpen(true)}
          >
            {currentUser.paid
              ? "Plan"
              : currentUser.id === "guest"
                ? "Sign in"
                : "Get Pro"}
          </Button>
        </div>
      </header>

      {/* —— Mobile header —— */}
      <header className="ff-mobile-header flex items-center gap-2 border-b border-border px-3 py-2 md:hidden">
        <Button
          asChild
          variant="ghost"
          size="icon"
          className="h-11 w-11 shrink-0"
          aria-label="Back to home"
        >
          <Link href="/">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-forest">Text Behind</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {saveLabel || "Editor"}
          </p>
        </div>
        <Button
          variant="outline"
          size="icon"
          className="h-11 w-11"
          onClick={undo}
          disabled={!canUndo}
          aria-label="Undo"
        >
          <Undo2 className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-11 w-11"
          onClick={redo}
          disabled={!canRedo}
          aria-label="Redo"
        >
          <Redo2 className="h-4 w-4" />
        </Button>
        <Button
          size="icon"
          className="h-11 w-11"
          disabled={!state.isImageSetupDone}
          onClick={() => setExportOpen(true)}
          aria-label="Export"
        >
          <Download className="h-4 w-4" />
        </Button>
      </header>

      {/* —— Desktop / tablet layout —— */}
      <div className="ff-studio-workspace hidden min-h-0 flex-1 md:grid md:grid-cols-1 md:gap-5 md:p-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(400px,0.95fr)] lg:items-start lg:gap-6 lg:px-6 xl:grid-cols-[minmax(0,1.38fr)_minmax(480px,1fr)] xl:gap-7 xl:px-8 2xl:max-w-[1680px] 2xl:mx-auto 2xl:w-full">
        <div className="flex min-w-0 flex-col gap-4">
          {!state.selectedImage ? (
            <EmptyCanvas
              onUpload={handleUpload}
              onSample={onSample}
              isProcessing={isProcessing}
            />
          ) : (
            <CanvasPreview />
          )}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface p-3 lg:hidden">
            {inspectorActions}
            {saveLabel && (
              <span className="w-full text-xs text-muted-foreground">
                {saveLabel}
              </span>
            )}
          </div>
          {!currentUser.paid && (
            <p className="text-xs text-muted-foreground">
              {Math.max(0, 2 - currentUser.images_generated)} free generations
              left
              {currentUser.id === "guest"
                ? " · Sign in to sync your account"
                : ""}
              {" · Photos stay in this browser unless you export"}
            </p>
          )}
        </div>
        <div className="hidden min-h-[28rem] w-full min-w-0 lg:block lg:sticky lg:top-4 lg:self-start lg:h-[calc(100dvh-5.5rem)]">
          <InspectorPanel
            userId={currentUser.id}
            isPro={isPro}
            actions={inspectorActions}
          />
          {saveLabel && (
            <p className="mt-2 text-xs text-muted-foreground">{saveLabel}</p>
          )}
        </div>
        {/* Tablet: inspector below canvas when two columns are too tight */}
        <div className="min-w-0 lg:hidden">
          <InspectorPanel
            userId={currentUser.id}
            isPro={isPro}
            actions={
              <Button
                variant="outline"
                className="min-h-11"
                onClick={handleUpload}
                disabled={isProcessing}
              >
                Replace photo
              </Button>
            }
          />
        </div>
      </div>

      {/* —— Mobile canvas-first shell —— */}
      <div className="ff-mobile-studio flex min-h-0 flex-1 flex-col md:hidden">
        <div className="min-h-0 flex-1 overflow-hidden px-3 pb-2 pt-3">
          {!state.selectedImage ? (
            <EmptyCanvas
              onUpload={handleUpload}
              onSample={onSample}
              isProcessing={isProcessing}
            />
          ) : (
            <CanvasPreview fillHeight className="h-full max-h-full" />
          )}
        </div>

        <nav
          className="ff-mobile-tabbar border-t border-border bg-surface"
          aria-label="Editor tools"
        >
          <div className="flex items-stretch justify-around px-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1">
            {INSPECTOR_TABS.map((tab) => {
              const active = mobileTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  className={cn(
                    "flex min-h-14 min-w-[3.25rem] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-medium transition",
                    active
                      ? "bg-surface-sage text-forest"
                      : "text-sage-dark hover:text-forest"
                  )}
                  onClick={() =>
                    setMobileTab((cur) => (cur === tab.id ? null : tab.id))
                  }
                >
                  {MOBILE_ICONS[tab.id]}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      <BottomSheet
        open={mobileTab !== null}
        onClose={() => setMobileTab(null)}
        title={
          INSPECTOR_TABS.find((t) => t.id === mobileTab)?.label || "Tools"
        }
        tall={mobileTab === "text" || mobileTab === "layers"}
        footer={
          <div className="flex gap-2">
            <Button
              className="min-h-12 flex-1"
              onClick={() => {
                setMobileTab(null);
                setExportOpen(true);
              }}
              disabled={!state.isImageSetupDone}
            >
              Export
            </Button>
            <Button
              variant="outline"
              className="min-h-12"
              onClick={() => setMobileTab(null)}
            >
              Done
            </Button>
          </div>
        }
      >
        {mobileTab && (
          <div className="space-y-4 pb-2">
            {mobileTab === "more" && (
              <div className="flex flex-col gap-2">
                <Button
                  className="min-h-12 w-full"
                  variant="secondary"
                  onClick={handleUpload}
                  disabled={isProcessing}
                >
                  {isProcessing ? "Processing…" : "Upload / replace photo"}
                </Button>
                <Button
                  className="min-h-12 w-full"
                  variant="outline"
                  disabled={!state.removedBgImageUrl}
                  onClick={openRefine}
                >
                  Refine mask
                </Button>
                <Button
                  className="min-h-12 w-full"
                  variant="ghost"
                  onClick={async () => {
                    await clearActiveProject();
                    resetImage();
                    setSaveLabel("Local project cleared");
                    setMobileTab(null);
                  }}
                >
                  Clear project
                </Button>
                <ToolSwitcher className="w-full justify-stretch [&>a]:flex-1" />
              </div>
            )}
            <InspectorContent
              tab={mobileTab}
              userId={currentUser.id}
              isPro={isPro}
            />
          </div>
        )}
      </BottomSheet>

      <ExportModal
        open={exportOpen}
        onOpenChange={setExportOpen}
        canvas={canvasRef.current}
        backgroundSrc={state.selectedImage}
        foregroundSrc={activeForegroundUrl}
        textSets={state.textSets}
        viewport={state.imageViewport}
        isPro={isPro}
        initialSizeId={state.exportSizeId || "original"}
        initialFormat={(state.exportFormat as ExportFormat) || "image/png"}
        onPrefsChange={setExportPrefs}
      />

      {maskOpen && state.removedBgImageUrl && (
        <MaskEditor
          originalCutoutUrl={state.removedBgImageUrl}
          workingCutoutUrl={state.refinedCutoutUrl}
          onClose={() => setMaskOpen(false)}
          onApply={(dataUrl) => {
            setRefinedCutout(dataUrl);
            setMaskOpen(false);
          }}
        />
      )}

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
        Fayframe currently ships Text Behind Image and Remove Background.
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
        <div className="fixed bottom-6 left-0 right-0 flex justify-center pb-[env(safe-area-inset-bottom)]">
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
        /* Mobile: above bottom tab bar. Desktop: bottom-left of canvas so it
           does not cover the inspector style grid. */
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-end p-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:justify-start md:p-4 md:pb-4">
          <Button
            className="pointer-events-auto min-h-11 shadow-md"
            variant="outline"
            onClick={() => setShowAuth(true)}
          >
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
