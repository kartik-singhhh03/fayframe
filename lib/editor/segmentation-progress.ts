import type { SegmentationProgress } from "./segmentation";

export type ProgressStageId =
  | "prepare"
  | "model"
  | "detect"
  | "mask"
  | "compose"
  | "done";

export type ProgressView = {
  stage: ProgressStageId;
  label: string;
  detail: string;
  /** 0–100 display value; may be indeterminate within a stage */
  percent: number;
  indeterminate: boolean;
};

const STAGE_ORDER: ProgressStageId[] = [
  "prepare",
  "model",
  "detect",
  "mask",
  "compose",
  "done",
];

function stageIndex(id: ProgressStageId) {
  return STAGE_ORDER.indexOf(id);
}

/**
 * Map IMG.LY progress keys to human stages without inventing fake percentages.
 * When a stage has no reliable fraction, mark indeterminate and park at the
 * stage floor so the UI never sits forever on a single misleading value.
 */
export function mapSegmentationProgress(
  progress: SegmentationProgress | null,
  options?: { floor?: number; previous?: ProgressView | null }
): ProgressView {
  const floor = options?.floor ?? 0;
  const prev = options?.previous ?? null;
  if (!progress) {
    return {
      stage: "prepare",
      label: "Preparing image",
      detail: "Reading your photo…",
      percent: Math.max(floor, 2),
      indeterminate: true,
    };
  }

  const key = (progress.key || "").toLowerCase();
  const rawPct =
    progress.total > 0
      ? Math.round((progress.current / progress.total) * 100)
      : 0;

  let stage: ProgressStageId = "detect";
  let label = "Detecting subject";
  let detail = "Running on-device segmentation…";
  let indeterminate = false;

  if (key.includes("fetch") || key.includes("download") || key.includes("model")) {
    stage = "model";
    label = "Loading model";
    detail = "Downloading the subject model (first run may take longer)…";
    indeterminate = progress.total <= 0;
  } else if (key.includes("compute") || key.includes("inference") || key.includes("process")) {
    stage = "detect";
    label = "Detecting subject";
    detail = "Separating the subject from the background…";
    // Many engines report a single mid-stage fraction for a long time.
    indeterminate = progress.total <= 0 || rawPct < 5 || (rawPct >= 20 && rawPct <= 35);
  } else if (key.includes("mask") || key.includes("decode")) {
    stage = "mask";
    label = "Generating mask";
    detail = "Building the cutout mask…";
    indeterminate = progress.total <= 0;
  } else {
    stage = "detect";
    label = "Processing photo";
    detail = "Working on your image…";
    indeterminate = progress.total <= 0 || (rawPct > 0 && rawPct < 40);
  }

  const stageFloor = Math.max(
    floor,
    stageIndex(stage) * 16,
    prev && stageIndex(prev.stage) <= stageIndex(stage) ? prev.percent : 0
  );

  let percent = indeterminate
    ? Math.max(stageFloor, Math.min(stageFloor + 8, 92))
    : Math.max(stageFloor, Math.min(rawPct, 96));

  // Never move backward vs previous display.
  if (prev && percent < prev.percent) percent = prev.percent;

  return { stage, label, detail, percent, indeterminate };
}

export function progressComplete(): ProgressView {
  return {
    stage: "done",
    label: "Complete",
    detail: "Preview ready",
    percent: 100,
    indeterminate: false,
  };
}

export function formatProgressLine(view: ProgressView): string {
  if (view.indeterminate) {
    return `${view.label}…`;
  }
  return `${view.label}: ${view.percent}%`;
}
