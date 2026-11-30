export type StudioMode = "text-behind" | "pop-out" | "poster";

export type PopOutPreset = "polaroid" | "phone" | "paper" | "magazine";

export type PosterCategory =
  | "sports"
  | "birthday"
  | "fashion"
  | "social"
  | "youtube"
  | "event";

export interface TextSet {
  id: number;
  text: string;
  fontFamily: string;
  top: number;
  left: number;
  color: string;
  fontSize: number;
  fontWeight: number;
  opacity: number;
  shadowColor: string;
  shadowSize: number;
  rotation: number;
  tiltX: number;
  tiltY: number;
  letterSpacing: number;
}

export interface SceneState {
  selectedImage: string | null;
  removedBgImageUrl: string | null;
  isImageSetupDone: boolean;
  textSets: TextSet[];
  mode: StudioMode;
  popOutPreset: PopOutPreset;
  posterTemplateId: string | null;
}

export function createDefaultTextSet(id = 1): TextSet {
  return {
    id,
    text: "edit",
    fontFamily: "Inter",
    top: 0,
    left: 0,
    color: "white",
    fontSize: 200,
    fontWeight: 800,
    opacity: 1,
    shadowColor: "rgba(0, 0, 0, 0.8)",
    shadowSize: 4,
    rotation: 0,
    tiltX: 0,
    tiltY: 0,
    letterSpacing: 0,
  };
}
