export interface PolaroidBackgroundPreset {
  id: string;
  name: string;
  /** Studio solid / gradient backgrounds (not photographic). */
  colors: string[];
  /** Optional mid radial wash for depth. */
  wash?: string;
  grain: number;
}

export const POLAROID_BACKGROUNDS: PolaroidBackgroundPreset[] = [
  {
    id: "studio-blush",
    name: "Studio Blush",
    colors: ["#e8a0b5", "#c97a94"],
    wash: "rgba(255,230,235,0.35)",
    grain: 0.42,
  },
  {
    id: "studio-sun",
    name: "Studio Sun",
    colors: ["#f0c94a", "#d4a82e"],
    wash: "rgba(255,248,210,0.3)",
    grain: 0.48,
  },
  {
    id: "studio-sage",
    name: "Studio Sage",
    colors: ["#9fb59a", "#7d9478"],
    wash: "rgba(220,235,215,0.28)",
    grain: 0.38,
  },
  {
    id: "studio-ink",
    name: "Studio Ink",
    colors: ["#1a1816", "#0c0b0a"],
    wash: "rgba(60,55,50,0.25)",
    grain: 0.28,
  },
  {
    id: "studio-cream",
    name: "Studio Cream",
    colors: ["#efe4cf", "#d9c9a8"],
    wash: "rgba(255,252,245,0.4)",
    grain: 0.5,
  },
  {
    id: "studio-slate",
    name: "Studio Slate",
    colors: ["#5c6570", "#3e4650"],
    wash: "rgba(180,190,200,0.2)",
    grain: 0.36,
  },
  {
    id: "studio-noir",
    name: "Studio Noir",
    colors: ["#2a2420", "#12100e"],
    wash: "rgba(90,70,50,0.2)",
    grain: 0.32,
  },
];

export function getPolaroidBackground(id: string): PolaroidBackgroundPreset {
  return (
    POLAROID_BACKGROUNDS.find((b) => b.id === id) || POLAROID_BACKGROUNDS[0]
  );
}
