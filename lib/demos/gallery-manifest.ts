/**
 * Typed metadata for public Text Behind Image portfolio compositions.
 * Paths point at files under /public/demos — originals are never renamed.
 */

export type DemoGalleryCategory =
  | "Editorial"
  | "Lifestyle"
  | "Travel"
  | "Nature"
  | "Fashion"
  | "Street photography"
  | "Portraits"
  | "Creative typography"
  | "Still life";

export type DemoGalleryLayoutSpan = "narrow" | "mid" | "wide" | "feature";

export type DemoGalleryItem = {
  id: string;
  src: string;
  title: string;
  description: string;
  typographyNote: string;
  category: DemoGalleryCategory;
  alt: string;
  width: number;
  height: number;
  format: "webp" | "png" | "jpg" | "jpeg";
  bytes: number;
  aspectRatio: number;
  layoutSpan: DemoGalleryLayoutSpan;
  composition: "standalone";
  suitableForPortfolio: true;
  /** Prefer for above-the-fold gallery eager load (first row). */
  priority?: boolean;
};

export type DemoExcludedAsset = {
  filename: string;
  reason: string;
};

/** Finished compositions suitable for the public portfolio gallery. */
export const DEMO_GALLERY_ITEMS: readonly DemoGalleryItem[] = [
  {
    id: "wander",
    src: "/demos/01-wander.webp",
    title: "Wander",
    description:
      "A cinematic night street portrait with vertical typography tucked behind the subject against city lights.",
    typographyNote:
      "The word Wander runs vertically so jacket, hair, and bag overlap the letterforms, keeping the type in true depth.",
    category: "Street photography",
    alt: "Night street portrait with vertical Wander typography placed behind the subject for a text-behind-image effect",
    width: 517,
    height: 969,
    format: "webp",
    bytes: 130_916,
    aspectRatio: 0.534,
    layoutSpan: "narrow",
    composition: "standalone",
    suitableForPortfolio: true,
    /** Only the first gallery tile competes with hero LCP — keep priority sparse. */
    priority: true,
  },
  {
    id: "nature",
    src: "/demos/02-nature.webp",
    title: "Nature",
    description:
      "An editorial greenhouse portrait surrounded by lush foliage, with oversized script typography woven through the scene.",
    typographyNote:
      "Mint script spelling nature sits behind the seated subject while remaining in front of distant plants and glass structure.",
    category: "Nature",
    alt: "Greenhouse portrait with mint nature script layered behind the seated subject",
    width: 476,
    height: 556,
    format: "webp",
    bytes: 96_694,
    aspectRatio: 0.856,
    layoutSpan: "mid",
    composition: "standalone",
    suitableForPortfolio: true,
  },
  {
    id: "cest-la-vie",
    src: "/demos/03-cest-la-vie.webp",
    title: "C'est la vie",
    description:
      "A relaxed outdoor café portrait with delicate script typography floating behind the subject.",
    typographyNote:
      "Soft white script for c'est la vie peeks around shoulders and sunglasses without covering the face.",
    category: "Lifestyle",
    alt: "Café portrait with delicate white c'est la vie script layered behind sunglasses and shoulders",
    width: 439,
    height: 556,
    format: "webp",
    bytes: 52_874,
    aspectRatio: 0.79,
    layoutSpan: "mid",
    composition: "standalone",
    suitableForPortfolio: true,
  },
  {
    id: "explore-golden-hour",
    src: "/demos/04-explore-golden-hour.webp",
    title: "Explore · golden hour",
    description:
      "A warm sunset mountain view with lowercase travel typography glowing behind the hiker.",
    typographyNote:
      "Yellow explore lettering sits in the mid-ground so the beanie and jacket overlap the type against the ridgeline.",
    category: "Travel",
    alt: "Golden-hour mountain portrait with yellow explore typography behind the subject",
    width: 439,
    height: 387,
    format: "webp",
    bytes: 31_594,
    aspectRatio: 1.134,
    layoutSpan: "wide",
    composition: "standalone",
    suitableForPortfolio: true,
  },
  {
    id: "create-script",
    src: "/demos/05-create.webp",
    title: "Create",
    description:
      "A bright lifestyle portrait with expressive pink script typography sweeping behind the subject.",
    typographyNote:
      "Stylized CREATE script arcs behind sunglasses and hair, leaving the face clear while the word remains readable.",
    category: "Creative typography",
    alt: "Outdoor portrait with pink script typography reading CREATE behind the subject",
    width: 482,
    height: 387,
    format: "webp",
    bytes: 36_620,
    aspectRatio: 1.245,
    layoutSpan: "wide",
    composition: "standalone",
    suitableForPortfolio: true,
  },
  {
    id: "explore-mountain",
    src: "/demos/06-explore-mountain.webp",
    title: "Explore · mountain",
    description:
      "A forest trail composition with bold uppercase travel type framed by trees and backpack straps.",
    typographyNote:
      "Large white EXPLORE lettering sits behind the hiker so foliage and gear create a layered depth stack.",
    category: "Travel",
    alt: "Mountain forest portrait with bold EXPLORE typography behind the hiker",
    width: 487,
    height: 456,
    format: "webp",
    bytes: 50_248,
    aspectRatio: 1.068,
    layoutSpan: "mid",
    composition: "standalone",
    suitableForPortfolio: true,
  },
  {
    id: "breathe",
    src: "/demos/07-breathe.webp",
    title: "Breathe",
    description:
      "An open-sky portrait with calm serif typography resting behind an upward gaze.",
    typographyNote:
      "White serif breathe lettering peeks around hair and shoulders against clear blue sky.",
    category: "Portraits",
    alt: "Sky portrait with white serif typography reading breathe behind the subject",
    width: 484,
    height: 456,
    format: "webp",
    bytes: 41_776,
    aspectRatio: 1.061,
    layoutSpan: "mid",
    composition: "standalone",
    suitableForPortfolio: true,
  },
  {
    id: "create-confidence",
    src: "/demos/create-confidence.webp",
    title: "Create confidence",
    description:
      "A fashion-forward city portrait with monumental block typography wrapping the trench-coated subject.",
    typographyNote:
      "Bold white CREATE spans the frame; head and coat mask the center letters while C and E remain clearly visible.",
    category: "Fashion",
    alt: "City fashion portrait with large CREATE typography behind a subject in a trench coat",
    width: 1086,
    height: 1448,
    format: "webp",
    bytes: 69_264,
    aspectRatio: 0.75,
    layoutSpan: "feature",
    composition: "standalone",
    suitableForPortfolio: true,
  },
  {
    id: "grow-greenery",
    src: "/demos/grow-among-greenery.webp",
    title: "Grow",
    description:
      "A botanical still-life composition with oversized blue typography nested behind leafy foliage.",
    typographyNote:
      "GROW block letters sit behind monstera leaves on a stool so vegetation clips the type naturally.",
    category: "Still life",
    alt: "Potted plant still life with large blue GROW typography behind the leaves",
    width: 1086,
    height: 1448,
    format: "webp",
    bytes: 96_622,
    aspectRatio: 0.75,
    layoutSpan: "feature",
    composition: "standalone",
    suitableForPortfolio: true,
  },
  {
    id: "inspire-latte",
    src: "/demos/inspirational-latte.webp",
    title: "Inspire",
    description:
      "A sunlit tabletop still life with classic serif typography layered behind a coffee mug.",
    typographyNote:
      "Black INSPIRE lettering peeks around the mug and saucer, keeping the drink as the clear foreground subject.",
    category: "Still life",
    alt: "Coffee still life with black serif INSPIRE typography behind the mug",
    width: 1086,
    height: 1448,
    format: "webp",
    bytes: 92_644,
    aspectRatio: 0.75,
    layoutSpan: "feature",
    composition: "standalone",
    suitableForPortfolio: true,
  },
  {
    id: "make-it",
    src: "/demos/make-it-urban.webp",
    title: "Make it",
    description:
      "An urban street-style walk with stacked block typography reading as wall lettering behind the subject.",
    typographyNote:
      "MAKE IT sits on two lines behind the walker so torso and legs overlap the letterforms against concrete.",
    category: "Street photography",
    alt: "Urban street portrait with bold MAKE IT typography behind a walking subject",
    width: 1024,
    height: 1536,
    format: "webp",
    bytes: 211_856,
    aspectRatio: 0.667,
    layoutSpan: "narrow",
    composition: "standalone",
    suitableForPortfolio: true,
  },
] as const;

/** Assets kept in /public/demos but excluded from the portfolio gallery. */
export const DEMO_EXCLUDED_ASSETS: readonly DemoExcludedAsset[] = [
  {
    filename: "LICENSE.txt",
    reason: "Licence text, not a composition.",
  },
  {
    filename: "hero-source-cream.png",
    reason: "Original hero photograph; marketing uses hero-source-cream.webp.",
  },
  {
    filename: "hero-source-cream.webp",
    reason: "Homepage LCP hero photograph without finished typography layer.",
  },
  {
    filename: "hero-subject.png",
    reason: "Transparent hero cutout used in homepage layers, not a portfolio composition.",
  },
  {
    filename: "Create Confidence in the City-1.png",
    reason: "Original master; gallery serves create-confidence.webp.",
  },
  {
    filename: "Grow Among Greenery-3.png",
    reason: "Original master; gallery serves grow-among-greenery.webp.",
  },
  {
    filename: "Inspirational Latte Still Life-2.png",
    reason: "Original master; gallery serves inspirational-latte.webp.",
  },
  {
    filename: "Make It_ Urban Street Style-4.png",
    reason: "Original master; gallery serves make-it-urban.webp.",
  },
  {
    filename: "portrait-olive.jpg",
    reason: "Process/source portrait for Remove Background demos — no typography.",
  },
  {
    filename: "portrait-olive-cutout.png",
    reason: "Original cutout master; marketing uses portrait-olive-cutout.webp.",
  },
  {
    filename: "portrait-olive-cutout.webp",
    reason: "Remove Background showcase cutout — not a finished typography composition.",
  },
  {
    filename: "portrait-source.jpg",
    reason: "Unedited source portrait without typography.",
  },
  {
    filename: "portrait-cutout.png",
    reason: "Isolated cutout without typography.",
  },
] as const;

/** Featured finished artwork for the True Depth product section (full frame, no crop). */
export const TRUE_DEPTH_DEMO: Pick<
  DemoGalleryItem,
  "id" | "src" | "alt" | "width" | "height" | "title"
> = {
  id: "create-confidence",
  src: "/demos/create-confidence.webp",
  alt: "Fashion city portrait with monumental white CREATE typography layered behind a trench-coated subject",
  width: 1086,
  height: 1448,
  title: "Create confidence",
};

export function getDemoGalleryItem(id: string): DemoGalleryItem | undefined {
  return DEMO_GALLERY_ITEMS.find((item) => item.id === id);
}
