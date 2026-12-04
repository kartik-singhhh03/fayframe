import type { TextSet } from "@/lib/editor/types";

export type TextBehindPresetId =
  | "bold-creator"
  | "sports-energy"
  | "cinematic"
  | "luxury-editorial"
  | "fashion"
  | "neon"
  | "retro"
  | "minimal";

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
    zIndex: 1,
    gradientEnabled: false,
    gradientColor2: "#ff4d2e",
    glowSize: 0,
    glowColor: "rgba(255,255,255,0.8)",
    extrusionDepth: 0,
    extrusionColor: "rgba(0,0,0,0.45)",
    backgroundColor: "transparent",
    backgroundPadding: 8,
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
        shadowSize: 14,
        shadowColor: "rgba(0,0,0,0.8)",
        depth: "behind",
      }),
      layer({
        text: "NOW",
        fontFamily: "Oswald",
        fontSize: 72,
        fontWeight: 600,
        color: "#ff4d2e",
        top: -26,
        letterSpacing: 12,
        rotation: -2,
        depth: "front",
        shadowSize: 4,
      }),
    ],
  },
  {
    id: "sports-energy",
    name: "Sports Energy",
    category: "Sports",
    description: "Aggressive condensed energy with a number callout.",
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
        shadowSize: 10,
        rotation: -3,
        depth: "behind",
      }),
      layer({
        text: "07",
        fontFamily: "Oswald",
        fontSize: 280,
        color: "rgba(255,255,255,0.35)",
        top: 18,
        left: -18,
        fontWeight: 700,
        letterSpacing: -4,
        depth: "behind",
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
        shadowSize: 18,
        depth: "behind",
      }),
      layer({
        text: "A FILM BY",
        fontFamily: "Inter",
        fontSize: 36,
        fontWeight: 500,
        color: "rgba(245,230,200,0.7)",
        top: -22,
        letterSpacing: 14,
        depth: "front",
        shadowSize: 0,
      }),
    ],
  },
  {
    id: "luxury-editorial",
    name: "Luxury Editorial",
    category: "Editorial",
    description: "Tall elegant masthead with gold accent line.",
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
        depth: "behind",
      }),
      layer({
        text: "VOL. 01",
        fontFamily: "Inter",
        fontSize: 48,
        fontWeight: 500,
        color: "#c9a227",
        top: -28,
        letterSpacing: 10,
        depth: "front",
        shadowSize: 0,
      }),
    ],
  },
  {
    id: "fashion",
    name: "Fashion",
    category: "Fashion",
    description: "Magazine-serif issue title with restrained tracking.",
    swatch: ["#111111", "#f4f0ea"],
    free: false,
    textSets: [
      layer({
        text: "ISSUE",
        fontFamily: "Playfair Display",
        fontSize: 210,
        fontWeight: 700,
        color: "#ffffff",
        top: 10,
        letterSpacing: -2,
        opacity: 0.95,
        shadowSize: 8,
        depth: "behind",
      }),
      layer({
        text: "NO. 12",
        fontFamily: "Inter",
        fontSize: 42,
        fontWeight: 400,
        color: "rgba(255,255,255,0.75)",
        top: -24,
        left: 22,
        letterSpacing: 8,
        rotation: 90,
        depth: "front",
        shadowSize: 0,
      }),
    ],
  },
  {
    id: "neon",
    name: "Neon",
    category: "Nightlife",
    description: "Electric outline glow for nightlife and streamer looks.",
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
        depth: "behind",
      }),
      layer({
        text: "OPEN LATE",
        fontFamily: "Orbitron",
        fontSize: 40,
        fontWeight: 600,
        color: "#ff2bd6",
        top: -24,
        letterSpacing: 8,
        shadowColor: "rgba(255,43,214,0.7)",
        shadowSize: 12,
        depth: "front",
      }),
    ],
  },
  {
    id: "retro",
    name: "Retro",
    category: "Vintage",
    description: "Chunky display with warm vintage fill and outline.",
    swatch: ["#f4a261", "#264653"],
    free: false,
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
        rotation: -4,
        depth: "behind",
      }),
      layer({
        text: "1978",
        fontFamily: "Bebas Neue",
        fontSize: 64,
        color: "#f4a261",
        top: -22,
        letterSpacing: 6,
        depth: "front",
        shadowSize: 2,
      }),
    ],
  },
  {
    id: "minimal",
    name: "Minimal",
    category: "Clean",
    description: "Quiet single-word mark — maximum space, zero clutter.",
    swatch: ["#e8e4de", "#1a1a1a"],
    free: true,
    textSets: [
      layer({
        text: "STILL",
        fontFamily: "Inter",
        fontSize: 160,
        fontWeight: 300,
        color: "#ffffff",
        top: 0,
        letterSpacing: 24,
        opacity: 0.9,
        shadowSize: 0,
        depth: "behind",
      }),
    ],
  },
];

export function presetToTextSets(preset: TextBehindPreset, startId = 1): TextSet[] {
  return preset.textSets.map((set, i) => ({ ...set, id: startId + i }));
}
