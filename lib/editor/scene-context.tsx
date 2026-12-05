"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
  useRef,
} from "react";
import {
  createDefaultTextSet,
  DEFAULT_IMAGE_VIEWPORT,
  DEFAULT_POP_OUT_CONTROLS,
  type ImageViewport,
  type PopOutControls,
  type PopOutPreset,
  type SceneState,
  type StudioMode,
  type TextSet,
} from "./types";
import {
  mergePolaroidControls,
  type PolaroidVariant,
} from "./scenes/polaroid";
import {
  revokeObjectUrl,
  segmentSubject,
  validateImageFile,
} from "./segmentation";
import {
  createManagedObjectUrl,
  dataUrlToBlob,
} from "./image-source";

async function dataUrlToManaged(dataUrl: string): Promise<string | null> {
  try {
    const blob = await dataUrlToBlob(dataUrl);
    if (!blob.size) return null;
    return createManagedObjectUrl(blob);
  } catch {
    return null;
  }
}

type SceneAction =
  | { type: "SET_MODE"; mode: StudioMode }
  | { type: "SET_POPOUT"; preset: PopOutPreset }
  | { type: "SET_POLAROID_VARIANT"; variant: PolaroidVariant }
  | { type: "SET_POPOUT_CONTROLS"; controls: Partial<PopOutControls> }
  | { type: "SET_POSTER"; templateId: string | null }
  | { type: "SET_ORIGINAL"; url: string }
  | { type: "SET_CUTOUT"; url: string }
  | { type: "SET_REFINED_CUTOUT"; url: string | null }
  | { type: "SET_SETUP_DONE"; done: boolean }
  | { type: "SET_TEXT_SETS"; textSets: TextSet[] }
  | { type: "SET_PRESET"; presetId: string | null }
  | { type: "SET_VIEWPORT"; viewport: Partial<ImageViewport> }
  | { type: "RESET_VIEWPORT" }
  | { type: "SET_SHOW_BEFORE"; show: boolean }
  | { type: "SET_EXPORT_PREFS"; sizeId?: string; format?: string }
  | { type: "RESET_IMAGE" }
  | { type: "HYDRATE"; state: SceneState };

const initialState: SceneState = {
  selectedImage: null,
  removedBgImageUrl: null,
  refinedCutoutUrl: null,
  isImageSetupDone: false,
  textSets: [],
  mode: "text-behind",
  popOutPreset: "polaroid",
  polaroidVariant: "floating",
  popOutControls: mergePolaroidControls("floating"),
  posterTemplateId: null,
  activePresetId: null,
  imageViewport: { ...DEFAULT_IMAGE_VIEWPORT },
  showBefore: false,
  exportSizeId: "original",
  exportFormat: "image/png",
};

function normalizeTextSet(t: Partial<TextSet> & { id: number }): TextSet {
  return { ...createDefaultTextSet(t.id), ...t };
}

function reducer(state: SceneState, action: SceneAction): SceneState {
  switch (action.type) {
    case "SET_MODE":
      return {
        ...state,
        mode: action.mode,
        posterTemplateId:
          action.mode === "poster" && !state.posterTemplateId
            ? "sports-fire"
            : state.posterTemplateId,
      };
    case "SET_POPOUT":
      return { ...state, popOutPreset: action.preset };
    case "SET_POLAROID_VARIANT": {
      const controls = mergePolaroidControls(
        action.variant,
        state.popOutControls.caption
          ? { caption: state.popOutControls.caption }
          : undefined
      );
      return {
        ...state,
        popOutPreset: "polaroid",
        polaroidVariant: action.variant,
        popOutControls: controls,
      };
    }
    case "SET_POPOUT_CONTROLS":
      return {
        ...state,
        popOutControls: { ...state.popOutControls, ...action.controls },
      };
    case "SET_POSTER":
      return { ...state, posterTemplateId: action.templateId };
    case "SET_ORIGINAL":
      return {
        ...state,
        selectedImage: action.url,
        isImageSetupDone: false,
        removedBgImageUrl: null,
        refinedCutoutUrl: null,
        imageViewport: { ...DEFAULT_IMAGE_VIEWPORT },
        showBefore: false,
      };
    case "SET_CUTOUT":
      return {
        ...state,
        removedBgImageUrl: action.url,
        refinedCutoutUrl: null,
      };
    case "SET_REFINED_CUTOUT":
      return { ...state, refinedCutoutUrl: action.url };
    case "SET_SETUP_DONE":
      return { ...state, isImageSetupDone: action.done };
    case "SET_TEXT_SETS":
      return { ...state, textSets: action.textSets };
    case "SET_PRESET":
      return { ...state, activePresetId: action.presetId };
    case "SET_VIEWPORT":
      return {
        ...state,
        imageViewport: {
          ...state.imageViewport,
          ...action.viewport,
          zoom: Math.max(
            1,
            Math.min(3, action.viewport.zoom ?? state.imageViewport.zoom)
          ),
          offsetX: Math.max(
            -50,
            Math.min(50, action.viewport.offsetX ?? state.imageViewport.offsetX)
          ),
          offsetY: Math.max(
            -50,
            Math.min(50, action.viewport.offsetY ?? state.imageViewport.offsetY)
          ),
          cropTop: Math.max(
            0,
            Math.min(0.35, action.viewport.cropTop ?? state.imageViewport.cropTop)
          ),
          cropRight: Math.max(
            0,
            Math.min(
              0.35,
              action.viewport.cropRight ?? state.imageViewport.cropRight
            )
          ),
          cropBottom: Math.max(
            0,
            Math.min(
              0.35,
              action.viewport.cropBottom ?? state.imageViewport.cropBottom
            )
          ),
          cropLeft: Math.max(
            0,
            Math.min(
              0.35,
              action.viewport.cropLeft ?? state.imageViewport.cropLeft
            )
          ),
          brightness: Math.max(
            40,
            Math.min(
              160,
              action.viewport.brightness ?? state.imageViewport.brightness
            )
          ),
          contrast: Math.max(
            40,
            Math.min(
              160,
              action.viewport.contrast ?? state.imageViewport.contrast
            )
          ),
          saturation: Math.max(
            0,
            Math.min(
              200,
              action.viewport.saturation ?? state.imageViewport.saturation
            )
          ),
        },
      };
    case "RESET_VIEWPORT":
      return { ...state, imageViewport: { ...DEFAULT_IMAGE_VIEWPORT } };
    case "SET_SHOW_BEFORE":
      return { ...state, showBefore: action.show };
    case "SET_EXPORT_PREFS":
      return {
        ...state,
        exportSizeId: action.sizeId ?? state.exportSizeId,
        exportFormat: action.format ?? state.exportFormat,
      };
    case "RESET_IMAGE":
      return {
        ...state,
        selectedImage: null,
        removedBgImageUrl: null,
        refinedCutoutUrl: null,
        isImageSetupDone: false,
        imageViewport: { ...DEFAULT_IMAGE_VIEWPORT },
        showBefore: false,
      };
    case "HYDRATE":
      return {
        ...action.state,
        polaroidVariant: action.state.polaroidVariant || "floating",
        popOutControls:
          action.state.popOutControls || { ...DEFAULT_POP_OUT_CONTROLS },
        activePresetId: action.state.activePresetId ?? null,
        refinedCutoutUrl: action.state.refinedCutoutUrl ?? null,
        imageViewport: {
          ...DEFAULT_IMAGE_VIEWPORT,
          ...(action.state.imageViewport || {}),
        },
        showBefore: action.state.showBefore ?? false,
        exportSizeId: action.state.exportSizeId || "original",
        exportFormat: action.state.exportFormat || "image/png",
        textSets: (action.state.textSets || []).map((t) => normalizeTextSet(t)),
      };
    default:
      return state;
  }
}

interface SceneContextValue {
  state: SceneState;
  isProcessing: boolean;
  canUndo: boolean;
  canRedo: boolean;
  activeForegroundUrl: string | null;
  setMode: (mode: StudioMode) => void;
  setPopOutPreset: (preset: PopOutPreset) => void;
  setPolaroidVariant: (variant: PolaroidVariant) => void;
  updatePopOutControls: (controls: Partial<PopOutControls>) => void;
  setPosterTemplate: (id: string | null) => void;
  applyTextBehindPreset: (presetId: string, textSets: TextSet[]) => void;
  processFile: (file: File) => Promise<void>;
  addTextSet: () => void;
  updateTextSet: (id: number, attribute: string, value: unknown) => void;
  duplicateTextSet: (textSet: TextSet) => void;
  removeTextSet: (id: number) => void;
  reorderTextSet: (id: number, direction: "up" | "down") => void;
  updateViewport: (viewport: Partial<ImageViewport>) => void;
  resetViewport: () => void;
  setShowBefore: (show: boolean) => void;
  setRefinedCutout: (url: string | null) => void;
  setExportPrefs: (prefs: { sizeId?: string; format?: string }) => void;
  hydrateScene: (scene: SceneState) => void;
  undo: () => void;
  redo: () => void;
  resetImage: () => void;
}

const SceneContext = createContext<SceneContextValue | null>(null);

export function SceneProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const pastRef = useRef<SceneState[]>([]);
  const futureRef = useRef<SceneState[]>([]);
  const processOpRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const pushHistory = useCallback((snapshot: SceneState) => {
    pastRef.current = [...pastRef.current.slice(-39), snapshot];
    futureRef.current = [];
  }, []);

  const activeForegroundUrl =
    state.refinedCutoutUrl || state.removedBgImageUrl;

  const setMode = useCallback((mode: StudioMode) => {
    dispatch({ type: "SET_MODE", mode });
  }, []);

  const setPopOutPreset = useCallback((preset: PopOutPreset) => {
    dispatch({ type: "SET_POPOUT", preset });
  }, []);

  const setPolaroidVariant = useCallback((variant: PolaroidVariant) => {
    dispatch({ type: "SET_POLAROID_VARIANT", variant });
  }, []);

  const updatePopOutControls = useCallback(
    (controls: Partial<PopOutControls>) => {
      dispatch({ type: "SET_POPOUT_CONTROLS", controls });
    },
    []
  );

  const setPosterTemplate = useCallback((id: string | null) => {
    dispatch({ type: "SET_POSTER", templateId: id });
  }, []);

  const applyTextBehindPreset = useCallback(
    (presetId: string, textSets: TextSet[]) => {
      pushHistory(state);
      dispatch({ type: "SET_MODE", mode: "text-behind" });
      dispatch({
        type: "SET_TEXT_SETS",
        textSets: textSets.map((t, i) => ({
          ...normalizeTextSet(t),
          zIndex: i + 1,
        })),
      });
      dispatch({ type: "SET_PRESET", presetId });
      void import("@/lib/analytics/track").then(({ track }) => {
        void import("@/lib/analytics/events").then(({ AnalyticsEvents }) => {
          track(AnalyticsEvents.style_preset_selected, {
            tool_name: "text_behind_image",
            style_preset: String(presetId).slice(0, 64),
          });
        });
      });
    },
    [pushHistory, state]
  );

  const processFile = useCallback(
    async (file: File) => {
      const invalid = validateImageFile(file);
      if (invalid) throw new Error(invalid);
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      const opId = ++processOpRef.current;
      setIsProcessing(true);
      try {
        pushHistory(state);
        const prevOriginal = state.selectedImage;
        const prevCutout = state.removedBgImageUrl;
        const prevRefined = state.refinedCutoutUrl;
        // Keep the File/Blob behind the object URL so export can rehydrate
        // even if Android Chrome fails a second HTMLImageElement load.
        const imageUrl = createManagedObjectUrl(file);
        // Show original immediately; cutout arrives after segmentation.
        dispatch({ type: "SET_ORIGINAL", url: imageUrl });
        // Drop undo snapshots that still point at URLs we are about to revoke.
        pastRef.current = [];
        futureRef.current = [];
        // Safe to revoke previous blobs after state points at the new URL.
        revokeObjectUrl(prevOriginal);
        revokeObjectUrl(prevCutout);
        revokeObjectUrl(prevRefined);
        // Prefer the File blob for segmentation (avoids blob: reload races).
        const imageBlob = await segmentSubject({
          source: file,
          signal: ac.signal,
        });
        if (opId !== processOpRef.current) return;
        const cutoutUrl = createManagedObjectUrl(imageBlob);
        dispatch({ type: "SET_CUTOUT", url: cutoutUrl });
        dispatch({ type: "SET_SETUP_DONE", done: true });
        if (state.textSets.length === 0) {
          dispatch({
            type: "SET_TEXT_SETS",
            textSets: [createDefaultTextSet(1)],
          });
        }
      } catch (e) {
        if (opId !== processOpRef.current) return;
        if (e instanceof DOMException && e.name === "AbortError") return;
        throw e;
      } finally {
        if (opId === processOpRef.current) setIsProcessing(false);
      }
    },
    [pushHistory, state]
  );

  const addTextSet = useCallback(() => {
    pushHistory(state);
    const newId = Math.max(...state.textSets.map((s) => s.id), 0) + 1;
    dispatch({
      type: "SET_TEXT_SETS",
      textSets: [...state.textSets, createDefaultTextSet(newId)],
    });
    void import("@/lib/analytics/track").then(({ track }) => {
      void import("@/lib/analytics/events").then(({ AnalyticsEvents }) => {
        track(AnalyticsEvents.text_layer_added, {
          tool_name: "text_behind_image",
        });
      });
    });
  }, [pushHistory, state]);

  const updateTextSet = useCallback(
    (id: number, attribute: string, value: unknown) => {
      const target = state.textSets.find((set) => set.id === id);
      if (!target) return;
      if (target.locked && attribute !== "locked") return;
      // Skip no-op updates (e.g. re-selecting the same font after load).
      if (
        (target as unknown as Record<string, unknown>)[attribute] === value
      ) {
        return;
      }
      pushHistory(state);
      dispatch({
        type: "SET_TEXT_SETS",
        textSets: state.textSets.map((set) =>
          set.id === id ? { ...set, [attribute]: value } : set
        ),
      });
    },
    [pushHistory, state]
  );

  const duplicateTextSet = useCallback(
    (textSet: TextSet) => {
      pushHistory(state);
      const newId = Math.max(...state.textSets.map((s) => s.id), 0) + 1;
      dispatch({
        type: "SET_TEXT_SETS",
        textSets: [
          ...state.textSets,
          { ...textSet, id: newId, zIndex: (textSet.zIndex || 0) + 1 },
        ],
      });
    },
    [pushHistory, state]
  );

  const removeTextSet = useCallback(
    (id: number) => {
      pushHistory(state);
      dispatch({
        type: "SET_TEXT_SETS",
        textSets: state.textSets.filter((set) => set.id !== id),
      });
    },
    [pushHistory, state]
  );

  const reorderTextSet = useCallback(
    (id: number, direction: "up" | "down") => {
      pushHistory(state);
      const sorted = [...state.textSets].sort(
        (a, b) => (a.zIndex || a.id) - (b.zIndex || b.id)
      );
      const index = sorted.findIndex((t) => t.id === id);
      if (index < 0) return;
      const swapWith = direction === "up" ? index + 1 : index - 1;
      if (swapWith < 0 || swapWith >= sorted.length) return;
      const a = sorted[index];
      const b = sorted[swapWith];
      const next = state.textSets.map((t) => {
        if (t.id === a.id) return { ...t, zIndex: b.zIndex || b.id };
        if (t.id === b.id) return { ...t, zIndex: a.zIndex || a.id };
        return t;
      });
      dispatch({ type: "SET_TEXT_SETS", textSets: next });
    },
    [pushHistory, state]
  );

  const updateViewport = useCallback((viewport: Partial<ImageViewport>) => {
    dispatch({ type: "SET_VIEWPORT", viewport });
  }, []);

  const resetViewport = useCallback(() => {
    pushHistory(state);
    dispatch({ type: "RESET_VIEWPORT" });
  }, [pushHistory, state]);

  const setShowBefore = useCallback((show: boolean) => {
    dispatch({ type: "SET_SHOW_BEFORE", show });
  }, []);

  const setRefinedCutout = useCallback(
    (url: string | null) => {
      pushHistory(state);
      const prev = state.refinedCutoutUrl;
      // Mask editor returns a data URL — convert to a managed Blob URL so
      // export uses the same createImageBitmap path as uploads.
      if (url?.startsWith("data:")) {
        void dataUrlToManaged(url).then((managed) => {
          if (!managed) {
            dispatch({ type: "SET_REFINED_CUTOUT", url });
            return;
          }
          revokeObjectUrl(prev);
          dispatch({ type: "SET_REFINED_CUTOUT", url: managed });
        });
        return;
      }
      if (prev && prev !== url) revokeObjectUrl(prev);
      dispatch({ type: "SET_REFINED_CUTOUT", url });
    },
    [pushHistory, state]
  );

  const setExportPrefs = useCallback(
    (prefs: { sizeId?: string; format?: string }) => {
      dispatch({
        type: "SET_EXPORT_PREFS",
        sizeId: prefs.sizeId,
        format: prefs.format,
      });
    },
    []
  );

  const hydrateScene = useCallback((scene: SceneState) => {
    dispatch({ type: "HYDRATE", state: scene });
  }, []);

  const undo = useCallback(() => {
    const previous = pastRef.current.pop();
    if (!previous) return;
    futureRef.current.push(state);
    dispatch({ type: "HYDRATE", state: previous });
  }, [state]);

  const redo = useCallback(() => {
    const next = futureRef.current.pop();
    if (!next) return;
    pastRef.current.push(state);
    dispatch({ type: "HYDRATE", state: next });
  }, [state]);

  const resetImage = useCallback(() => {
    abortRef.current?.abort();
    processOpRef.current += 1;
    pushHistory(state);
    revokeObjectUrl(state.selectedImage);
    revokeObjectUrl(state.removedBgImageUrl);
    revokeObjectUrl(state.refinedCutoutUrl);
    dispatch({ type: "RESET_IMAGE" });
    setIsProcessing(false);
  }, [pushHistory, state]);

  const value = useMemo<SceneContextValue>(
    () => ({
      state,
      isProcessing,
      canUndo: pastRef.current.length > 0,
      canRedo: futureRef.current.length > 0,
      activeForegroundUrl,
      setMode,
      setPopOutPreset,
      setPolaroidVariant,
      updatePopOutControls,
      setPosterTemplate,
      applyTextBehindPreset,
      processFile,
      addTextSet,
      updateTextSet,
      duplicateTextSet,
      removeTextSet,
      reorderTextSet,
      updateViewport,
      resetViewport,
      setShowBefore,
      setRefinedCutout,
      setExportPrefs,
      hydrateScene,
      undo,
      redo,
      resetImage,
    }),
    [
      state,
      isProcessing,
      activeForegroundUrl,
      setMode,
      setPopOutPreset,
      setPolaroidVariant,
      updatePopOutControls,
      setPosterTemplate,
      applyTextBehindPreset,
      processFile,
      addTextSet,
      updateTextSet,
      duplicateTextSet,
      removeTextSet,
      reorderTextSet,
      updateViewport,
      resetViewport,
      setShowBefore,
      setRefinedCutout,
      setExportPrefs,
      hydrateScene,
      undo,
      redo,
      resetImage,
    ]
  );

  return (
    <SceneContext.Provider value={value}>{children}</SceneContext.Provider>
  );
}

export function useScene() {
  const ctx = useContext(SceneContext);
  if (!ctx) throw new Error("useScene must be used within SceneProvider");
  return ctx;
}
