/** Local demo assets for Text Behind Image and Remove Background. */

export type SampleImage = {
  id: string;
  label: string;
  description: string;
  /** Public URL under /public */
  src: string;
  /** Optional precomputed cutout for marketing demos only */
  cutoutSrc?: string;
  credit: string;
};

export const STUDIO_SAMPLES: SampleImage[] = [
  {
    id: "portrait",
    label: "Portrait",
    description:
      "Smiling close-up portrait sample for placing typography behind the subject",
    src: "/demos/portrait-source.jpg",
    cutoutSrc: "/demos/portrait-cutout.png",
    credit: "Photo © Michael Dam / Unsplash License",
  },
];

export const REMOVE_BG_SAMPLES: SampleImage[] = [
  {
    id: "portrait",
    label: "Portrait",
    description:
      "Portrait sample with soft hair edges for transparent background removal",
    src: "/demos/portrait-source.jpg",
    cutoutSrc: "/demos/portrait-cutout.png",
    credit: "Photo © Michael Dam / Unsplash License",
  },
];

export async function fetchSampleAsFile(sample: SampleImage): Promise<File> {
  const res = await fetch(sample.src);
  if (!res.ok) throw new Error(`Could not load sample “${sample.label}”`);
  const blob = await res.blob();
  const ext = sample.src.split(".").pop() || "jpg";
  const type = blob.type || `image/${ext === "jpg" ? "jpeg" : ext}`;
  return new File([blob], `sample-${sample.id}.${ext}`, { type });
}
