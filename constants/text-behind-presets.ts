import type { TextSet } from "@/lib/editor/types";

export type TextBehindPresetId =
  | "bold-creator"
  | "sports-energy"
  | "cinematic"
  | "minimal-editorial"
  | "luxury-fashion"
  | "neon"
  | "retro"
  | "music-poster";

export interface TextBehindPreset {
  id: TextBehindPresetId;
  name: string;
  category: string;
  description: string;
  /** CSS thumbnail accents */
  swatch: [string, string];
  /** Editable layers applied to the scene (never flattened). */
  textSets: Omit<TextSet, "id">[];
  free: boolean;
}

function layer(
  partial: Partial<Omit<TextSet, "id">> & Pick<Omit<TextSet, "id">, "text">
): Omit<TextSet, "id"> {
  return {
    fontFamily: "Inter",
    top: 0,
    left: 0,
    color: "#ffffff",
    fontSize: 160,
    fontWeight: 800,
    opacity: 1,
    shadowColor: "rgba(0,0,0,0.65)",
    shadowSize: 8,
    rotation: 0,
    tiltX: 0,
    tiltY: 0,
    letterSpacing: 0,
    lineHeight: 1.05,
    textAlign: "center",
    strokeColor: "transparent",
    strokeWidth: 0,
    depth: "behind",
    visible: true,
    locked: false,
    ...partial,
  };
}

export const TEXT_BEHIND_PRESETS: TextBehindPreset[] = [
  {
    id: "bold-creator",
    name: "Bold Creator",
    category: "Creator",
    description: "Huge condensed sans stacked behind the subject.",
    swatch: ["#ff4d2e", "#111111"],
    free: true,
    textSets: [
      layer({
        text: "CREATE",
        fontFamily: "Oswald",
        fontSize: 220,
        fontWeight: 700,
        color: "#ffffff",
        top: 8,
        letterSpacing: 8,
        shadowSize: 12,
      }),
    ],
  },
  {
    id: "sports-energy",
    name: "Sports Energy",
    category: "Sports",
    description: "Aggressive italic energy with a number callout.",
    swatch: ["#e10600", "#0a0a0a"],
    free: true,
    textSets: [
      layer({
        text: "UNSTOPPABLE",
        fontFamily: "Bebas Neue",
        fontSize: 180,
        color: "#ff2d2d",
        top: -6,
        letterSpacing: 4,
        strokeColor: "#ffffff",
        strokeWidth: 2,
      }),
      layer({
        text: "07",
        fontFamily: "Oswald",
        fontSize: 280,
        color: "rgba(255,255,255,0.35)",
        top: 18,
        left: -18,
        fontWeight: 700,
      }),
    ],
  },
  {
    id: "cinematic",
    name: "Cinematic",
    category: "Film",
    description: "Wide tracking title with soft shadow depth.",
    swatch: ["#d4af37", "#1a1520"],
    free: true,
    textSets: [
      layer({
        text: "FEATURE",
        fontFamily: "Cinzel",
        fontSize: 140,
        fontWeight: 600,
        color: "#f5e6c8",
        letterSpacing: 18,
        top: 4,
        shadowColor: "rgba(0,0,0,0.85)",
        shadowSize: 16,
      }),
    ],
  },
  {
    id: "minimal-editorial",
    name: "Minimal Editorial",
    category: "Editorial",
    description: "Quiet serif masthead — fashion-magazine restraint.",
    swatch: ["#111111", "#f4f0ea"],
    free: true,
    textSets: [
      layer({
        text: "ISSUE",
        fontFamily: "Playfair Display",
        fontSize: 200,
        fontWeight: 700,
        color: "#ffffff",
        top: 10,
        letterSpacing: -2,
        opacity: 0.95,
      }),
    ],
  },
  {
    id: "luxury-fashion",
    name: "Luxury Fashion",
    category: "Fashion",
    description: "Tall elegant type with gold accent line energy.",
    swatch: ["#c9a227", "#2b2118"],
    free: false,
    textSets: [
      layer({
        text: "ATELIER",
        fontFamily: "Cormorant Garamond",
        fontSize: 190,
        fontWeight: 600,
        color: "#f0e6d2",
        letterSpacing: 14,
        top: 0,
        shadowColor: "rgba(80,50,10,0.55)",
        shadowSize: 10,
      }),
      layer({
        text: "VOL. 01",
        fontFamily: "Inter",
        fontSize: 48,
        fontWeight: 500,
        color: "#c9a227",
        top: -28,
        letterSpacing: 10,
      }),
    ],
  },
  {
    id: "neon",
    name: "Neon",
    category: "Nightlife",
    description: "Electric outline glow for nightlife / streamer looks.",
    swatch: ["#39ff14", "#120818"],
    free: false,
    textSets: [
      layer({
        text: "AFTER DARK",
        fontFamily: "Orbitron",
        fontSize: 120,
        fontWeight: 700,
        color: "#39ff14",
        letterSpacing: 6,
        top: 2,
        shadowColor: "rgba(57,255,20,0.85)",
        shadowSize: 24,
        strokeColor: "#9bff8a",
        strokeWidth: 1,
      }),
    ],
  },
  {
    id: "retro",
    name: "Retro",
    category: "Vintage",
    description: "Chunky display with warm vintage fill.",
    swatch: ["#f4a261", "#264653"],
    free: true,
    textSets: [
      layer({
        text: "REWIND",
        fontFamily: "Alfa Slab One",
        fontSize: 170,
        color: "#e9c46a",
        top: 6,
        letterSpacing: 2,
        strokeColor: "#264653",
        strokeWidth: 3,
        shadowColor: "rgba(38,70,83,0.6)",
        shadowSize: 6,
      }),
    ],
  },
  {
    id: "music-poster",
    name: "Music Poster",
    category: "Music",
    description: "Stacked title + subtitle for singles and tour drops.",
    swatch: ["#a855f7", "#0f0a1a"],
    free: false,
    textSets: [
      layer({
        text: "LIVE",
        fontFamily: "Bebas Neue",
        fontSize: 240,
        color: "#ffffff",
        top: 12,
        letterSpacing: 10,
      }),
      layer({
        text: "WORLD TOUR",
        fontFamily: "Inter",
        fontSize: 56,
        fontWeight: 600,
        color: "#c084fc",
        top: -22,
        letterSpacing: 12,
      }),
    ],
  },
];

export function presetToTextSets(preset: TextBehindPreset, startId = 1): TextSet[] {
  return preset.textSets.map((set, i) => ({ ...set, id: startId + i }));
}
