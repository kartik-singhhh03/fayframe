/**
 * Guards export image loading + composition fidelity contracts.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const compose = readFileSync(join(root, "lib/editor/compose.ts"), "utf8");
const cutout = readFileSync(join(root, "lib/editor/cutout-export.ts"), "utf8");
const imageSource = readFileSync(
  join(root, "lib/editor/image-source.ts"),
  "utf8"
);
const exportTs = readFileSync(join(root, "lib/editor/export.ts"), "utf8");
const geometry = readFileSync(
  join(root, "lib/editor/composition-geometry.ts"),
  "utf8"
);
const sceneCtx = readFileSync(join(root, "lib/editor/scene-context.tsx"), "utf8");
const projectStore = readFileSync(
  join(root, "lib/editor/project-store.ts"),
  "utf8"
);
const exportModal = readFileSync(
  join(root, "components/studio/export-modal.tsx"),
  "utf8"
);
const canvasPreview = readFileSync(
  join(root, "components/studio/canvas-preview.tsx"),
  "utf8"
);

assert.match(imageSource, /createManagedObjectUrl/);
assert.match(imageSource, /createImageBitmap/);
assert.match(imageSource, /registerDecodedImage/);
assert.match(imageSource, /getDecodedImage/);
assert.match(imageSource, /loadDrawable/);
assert.match(imageSource, /naturalWidth/);
assert.doesNotMatch(
  imageSource,
  /naturalWidth\s*\|\|\s*img\.width/
);

assert.match(compose, /export async function loadImage/);
assert.match(compose, /loadDrawable/);
assert.match(compose, /renderComposition/);
assert.match(compose, /textFontSizePx/);
assert.doesNotMatch(compose, /fontSize\s*\*\s*3/);

assert.match(geometry, /DESIGN_WIDTH\s*=\s*1080/);
assert.match(geometry, /fitSourceToDest/);
assert.match(geometry, /captureCompositionSnapshot/);

assert.match(cutout, /loadDrawable/);
assert.match(cutout, /Math\.min\(targetW \/ srcW/);
assert.doesNotMatch(cutout, /crossOrigin\s*=\s*"anonymous"/);

assert.match(exportTs, /renderComposition/);
assert.match(exportTs, /fitMode/);
assert.match(exportTs, /fitSourceToDest/);
assert.match(exportTs, /contain/);
assert.doesNotMatch(exportTs, /Math\.max\(\s*targetW \/ composed\.width/);
assert.match(exportTs, /textFingerprint/);
assert.match(exportTs, /Download ready/);

assert.match(sceneCtx, /createManagedObjectUrl\(file\)/);
assert.match(sceneCtx, /source:\s*file/);
assert.match(sceneCtx, /pastRef\.current\s*=\s*\[\]/);

assert.match(projectStore, /originalBlob/);
assert.match(projectStore, /MAX_PERSIST_BYTES/);
assert.match(projectStore, /QuotaExceededError/);

assert.match(canvasPreview, /renderComposition/);
assert.match(canvasPreview, /captureCompositionSnapshot/);
assert.match(canvasPreview, /PREVIEW_MAX_EDGE/);
assert.match(exportModal, /captureCompositionSnapshot/);
assert.match(exportModal, /getCanvas/);
assert.match(canvasPreview, /minHeight:\s*240/);

console.log("test-export-image-load: ok");
