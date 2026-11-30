import type { PopOutPreset, PosterCategory } from "@/lib/editor/types";

export interface PosterTemplate {
  id: string;
  name: string;
  category: PosterCategory;
  headline: string;
  subhead: string;
  accent: string;
  background: string;
  exportLabel: string;
}

export const POP_OUT_PRESETS: {
  id: PopOutPreset;
  name: string;
  description: string;
}[] = [
  {
    id: "polaroid",
    name: "Polaroid Pop",
    description: "Classic instant-frame break with soft shadow",
  },
  {
    id: "phone",
    name: "Phone Escape",
    description: "Subject climbing out of a device bezel",
  },
  {
    id: "paper",
    name: "Paper Break",
    description: "Torn-paper portal with layered edges",
  },
  {
    id: "magazine",
    name: "Magazine Pop",
    description: "Editorial cover crop with bold type band",
  },
];

export const POSTER_TEMPLATES: PosterTemplate[] = [
  {
    id: "sports-fire",
    name: "Arena Fire",
    category: "sports",
    headline: "UNSTOPPABLE",
    subhead: "MATCH DAY",
    accent: "#FF4D2E",
    background: "#0A0A0A",
    exportLabel: "Sports Poster",
  },
  {
    id: "birthday-glow",
    name: "Birthday Glow",
    category: "birthday",
    headline: "HAPPY BIRTHDAY",
    subhead: "MAKE A WISH",
    accent: "#F5C542",
    background: "#141018",
    exportLabel: "Birthday Poster",
  },
  {
    id: "fashion-noir",
    name: "Fashion Noir",
    category: "fashion",
    headline: "ISSUE 01",
    subhead: "EDITORIAL",
    accent: "#E8E2D6",
    background: "#111111",
    exportLabel: "Fashion Cover",
  },
  {
    id: "ig-square",
    name: "Social Square",
    category: "social",
    headline: "BREAK THE FRAME",
    subhead: "@YOU",
    accent: "#FF4D2E",
    background: "#0C0C0C",
    exportLabel: "Instagram Post",
  },
  {
    id: "yt-thumb",
    name: "YouTube Thumb",
    category: "youtube",
    headline: "WATCH THIS",
    subhead: "NEW DROP",
    accent: "#FF0000",
    background: "#0A0A0A",
    exportLabel: "YouTube Thumbnail",
  },
  {
    id: "event-night",
    name: "Night Event",
    category: "event",
    headline: "TONIGHT",
    subhead: "DOORS 8PM",
    accent: "#7CFFB2",
    background: "#0B1020",
    exportLabel: "Event Poster",
  },
];
