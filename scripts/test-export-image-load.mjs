/**
 * Guards against Android Chrome export failures from fragile second-decodes.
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
assert.match(imageSource, /registerDecodedImage/);
assert.match(imageSource, /getDecodedImage/);
assert.match(imageSource, /loadDrawable/);
assert.match(imageSource, /reuse-decoded-element|decodedHit/);

assert.match(compose, /export async function loadImage/);
assert.match(compose, /loadDrawable/);
assert.match(compose, /ComposeResult/);
assert.match(compose, /return \{ width: canvas\.width, height: canvas\.height \}/);

assert.match(cutout, /loadDrawable/);
assert.doesNotMatch(cutout, /crossOrigin\s*=\s*"anonymous"/);

assert.match(exportTs, /drawImage\(fullCanvas/);
assert.match(exportTs, /document\.createElement\("canvas"\)/);
assert.doesNotMatch(exportTs, /loadDrawable\(fullResUrl\)/);
assert.match(exportTs, /Download ready/);

assert.match(sceneCtx, /createManagedObjectUrl\(file\)/);
assert.match(sceneCtx, /source:\s*file/);
assert.match(sceneCtx, /pastRef\.current\s*=\s*\[\]/);

assert.match(projectStore, /originalBlob/);
assert.match(projectStore, /MAX_PERSIST_BYTES/);
assert.match(projectStore, /QuotaExceededError/);

assert.match(canvasPreview, /registerDecodedImage/);
assert.match(canvasPreview, /onLoad/);
assert.match(exportModal, /getCanvas/);
assert.match(canvasPreview, /aspectRatio:\s*"1 \/ 1"/);
assert.match(canvasPreview, /minHeight:\s*240/);
assert.match(canvasPreview, /PreviewImage/);

console.log("test-export-image-load: ok");
