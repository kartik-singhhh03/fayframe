"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
  useRef,
} from "react";
import { removeBackground } from "@imgly/background-removal";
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

type SceneAction =
  | { type: "SET_MODE"; mode: StudioMode }
  | { type: "SET_POPOUT"; preset: PopOutPreset }
  | { type: "SET_POLAROID_VARIANT"; variant: PolaroidVariant }
  | { type: "SET_POPOUT_CONTROLS"; controls: Partial<PopOutControls> }
  | { type: "SET_POSTER"; templateId: string | null }
  | { type: "SET_ORIGINAL"; url: string }
  | { type: "SET_CUTOUT"; url: string }
  | { type: "SET_SETUP_DONE"; done: boolean }
  | { type: "SET_TEXT_SETS"; textSets: TextSet[] }
  | { type: "SET_PRESET"; presetId: string | null }
  | { type: "SET_VIEWPORT"; viewport: Partial<ImageViewport> }
  | { type: "RESET_VIEWPORT" }
  | { type: "SET_SHOW_BEFORE"; show: boolean }
  | { type: "RESET_IMAGE" }
  | { type: "HYDRATE"; state: SceneState };

const initialState: SceneState = {
  selectedImage: null,
  removedBgImageUrl: null,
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
};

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
        imageViewport: { ...DEFAULT_IMAGE_VIEWPORT },
        showBefore: false,
      };
    case "SET_CUTOUT":
      return { ...state, removedBgImageUrl: action.url };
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
            Math.min(
              50,
              action.viewport.offsetX ?? state.imageViewport.offsetX
            )
          ),
          offsetY: Math.max(
            -50,
            Math.min(
              50,
              action.viewport.offsetY ?? state.imageViewport.offsetY
            )
          ),
          cropTop: Math.max(
            0,
            Math.min(
              0.35,
              action.viewport.cropTop ?? state.imageViewport.cropTop
            )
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
        },
      };
    case "RESET_VIEWPORT":
      return { ...state, imageViewport: { ...DEFAULT_IMAGE_VIEWPORT } };
    case "SET_SHOW_BEFORE":
      return { ...state, showBefore: action.show };
    case "RESET_IMAGE":
      return {
        ...state,
        selectedImage: null,
        removedBgImageUrl: null,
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
        imageViewport: action.state.imageViewport
          ? { ...DEFAULT_IMAGE_VIEWPORT, ...action.state.imageViewport }
          : { ...DEFAULT_IMAGE_VIEWPORT },
        showBefore: action.state.showBefore ?? false,
        textSets: (action.state.textSets || []).map((t) => ({
          ...createDefaultTextSet(t.id),
          ...t,
        })),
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
  updateViewport: (viewport: Partial<ImageViewport>) => void;
  resetViewport: () => void;
  setShowBefore: (show: boolean) => void;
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

  const pushHistory = useCallback((snapshot: SceneState) => {
    pastRef.current = [...pastRef.current.slice(-39), snapshot];
    futureRef.current = [];
  }, []);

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
      dispatch({ type: "SET_TEXT_SETS", textSets });
      dispatch({ type: "SET_PRESET", presetId });
    },
    [pushHistory, state]
  );

  const processFile = useCallback(
    async (file: File) => {
      setIsProcessing(true);
      try {
        pushHistory(state);
        const imageUrl = URL.createObjectURL(file);
        dispatch({ type: "SET_ORIGINAL", url: imageUrl });
        // Preserve existing IMG.LY segmentation path (no model config changes).
        const imageBlob = await removeBackground(imageUrl);
        const cutoutUrl = URL.createObjectURL(imageBlob);
        dispatch({ type: "SET_CUTOUT", url: cutoutUrl });
        dispatch({ type: "SET_SETUP_DONE", done: true });
        if (state.textSets.length === 0) {
          dispatch({
            type: "SET_TEXT_SETS",
            textSets: [createDefaultTextSet(1)],
          });
        }
      } finally {
        setIsProcessing(false);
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
  }, [pushHistory, state]);

  const updateTextSet = useCallback(
    (id: number, attribute: string, value: unknown) => {
      const target = state.textSets.find((set) => set.id === id);
      if (target?.locked && attribute !== "locked") return;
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
        textSets: [...state.textSets, { ...textSet, id: newId }],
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

  const updateViewport = useCallback((viewport: Partial<ImageViewport>) => {
    // Continuous sliders — skip history spam; Reset position is the undo path.
    dispatch({ type: "SET_VIEWPORT", viewport });
  }, []);

  const resetViewport = useCallback(() => {
    pushHistory(state);
    dispatch({ type: "RESET_VIEWPORT" });
  }, [pushHistory, state]);

  const setShowBefore = useCallback((show: boolean) => {
    dispatch({ type: "SET_SHOW_BEFORE", show });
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
    pushHistory(state);
    dispatch({ type: "RESET_IMAGE" });
  }, [pushHistory, state]);

  const value = useMemo<SceneContextValue>(
    () => ({
      state,
      isProcessing,
      canUndo: pastRef.current.length > 0,
      canRedo: futureRef.current.length > 0,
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
      updateViewport,
      resetViewport,
      setShowBefore,
      undo,
      redo,
      resetImage,
    }),
    [
      state,
      isProcessing,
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
      updateViewport,
      resetViewport,
      setShowBefore,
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
