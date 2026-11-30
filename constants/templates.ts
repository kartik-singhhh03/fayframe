import type { PosterCategory } from "@/lib/editor/types";
import { POP_OUT_TEMPLATES } from "@/lib/editor/popout-templates";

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

/** UI list derived from reusable pop-out template configs. */
export const POP_OUT_PRESETS = (
  Object.values(POP_OUT_TEMPLATES) as Array<{
    id: (typeof POP_OUT_TEMPLATES)[keyof typeof POP_OUT_TEMPLATES]["id"];
    name: string;
    description: string;
  }>
).map((t) => ({
  id: t.id,
  name: t.name,
  description: t.description,
}));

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
