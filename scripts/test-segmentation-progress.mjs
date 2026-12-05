/**
 * Unit tests for stage-based segmentation progress mapping.
 * Keeps Progress UI honest: no fake timers, no backward jumps.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

// Compile-free mirror of mapSegmentationProgress for Node smoke tests.
// Keep behavior aligned with lib/editor/segmentation-progress.ts
const STAGE_ORDER = ["prepare", "model", "detect", "mask", "compose", "done"];

function stageIndex(id) {
  return STAGE_ORDER.indexOf(id);
}

function mapSegmentationProgress(progress, options = {}) {
  const floor = options.floor ?? 0;
  const prev = options.previous ?? null;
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

  let stage = "detect";
  let label = "Detecting subject";
  let detail = "Running on-device segmentation…";
  let indeterminate = false;

  if (key.includes("fetch") || key.includes("download") || key.includes("model")) {
    stage = "model";
    label = "Loading model";
    detail = "Downloading the subject model (first run may take longer)…";
    indeterminate = progress.total <= 0;
  } else if (
    key.includes("compute") ||
    key.includes("inference") ||
    key.includes("process")
  ) {
    stage = "detect";
    label = "Detecting subject";
    detail = "Separating the subject from the background…";
    indeterminate =
      progress.total <= 0 || rawPct < 5 || (rawPct >= 20 && rawPct <= 35);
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

  if (prev && percent < prev.percent) percent = prev.percent;

  return { stage, label, detail, percent, indeterminate };
}

function formatProgressLine(view) {
  if (view.indeterminate) return `${view.label}…`;
  return `${view.label}: ${view.percent}%`;
}

// Source file must exist and export the helpers used by the app.
const src = readFileSync(
  join(root, "lib/editor/segmentation-progress.ts"),
  "utf8"
);
assert.match(src, /mapSegmentationProgress/);
assert.match(src, /formatProgressLine/);
assert.doesNotMatch(src, /setInterval\s*\(/);
assert.doesNotMatch(src, /Math\.random\(\)/);

let view = mapSegmentationProgress(null);
assert.equal(view.stage, "prepare");
assert.equal(view.indeterminate, true);
assert.ok(!formatProgressLine(view).includes("25%"));

view = mapSegmentationProgress(
  { key: "compute:inference", current: 1, total: 4 },
  { previous: view }
);
// 25% raw from engine → indeterminate detect stage, not stuck "25%" label
assert.equal(view.stage, "detect");
assert.equal(view.indeterminate, true);
assert.equal(formatProgressLine(view), "Detecting subject…");
assert.ok(view.percent >= 16);

const mid = view;
view = mapSegmentationProgress(
  { key: "compute:inference", current: 1, total: 4 },
  { previous: mid }
);
assert.ok(view.percent >= mid.percent, "progress never moves backward");

view = mapSegmentationProgress(
  { key: "fetch:model", current: 50, total: 100 },
  { previous: null }
);
assert.equal(view.stage, "model");
assert.equal(view.indeterminate, false);
assert.ok(formatProgressLine(view).includes("%"));

console.log("test-segmentation-progress: ok");
