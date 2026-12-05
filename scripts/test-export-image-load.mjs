/**
 * Guards against Android Chrome export failures from fragile blob:/data: reloads.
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
assert.match(imageSource, /blobRegistry|registerObjectUrl/);
assert.match(imageSource, /loadDrawable/);

assert.match(compose, /export async function loadImage/);
assert.match(compose, /loadDrawable/);
assert.match(compose, /Could not read the project image/);
assert.match(compose, /canvas\.toBlob/);
assert.match(compose, /createManagedObjectUrl/);

assert.match(cutout, /loadDrawable/);
assert.doesNotMatch(cutout, /crossOrigin\s*=\s*"anonymous"/);

assert.match(exportTs, /loadDrawable/);
assert.match(exportTs, /Loading source/);
assert.match(exportTs, /Download ready/);

assert.match(sceneCtx, /createManagedObjectUrl\(file\)/);
assert.match(sceneCtx, /source:\s*file/);
assert.match(sceneCtx, /pastRef\.current\s*=\s*\[\]/);

assert.match(projectStore, /originalBlob/);
assert.match(projectStore, /DB_VERSION\s*=\s*3/);
assert.match(projectStore, /createManagedObjectUrl/);

assert.match(exportModal, /getCanvas/);
assert.match(canvasPreview, /aspectRatio:\s*"1 \/ 1"/);
assert.match(canvasPreview, /minHeight:\s*240/);
assert.match(canvasPreview, /PreviewImage/);
assert.doesNotMatch(
  canvasPreview,
  /fillHeight\s*\?\s*"h-full min-h-0/
);

console.log("test-export-image-load: ok");
