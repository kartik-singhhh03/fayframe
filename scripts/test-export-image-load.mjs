/**
 * Guards against Android Chrome export failures from crossOrigin on blob/data URLs.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const compose = readFileSync(join(root, "lib/editor/compose.ts"), "utf8");
const cutout = readFileSync(join(root, "lib/editor/cutout-export.ts"), "utf8");
const exportModal = readFileSync(
  join(root, "components/studio/export-modal.tsx"),
  "utf8"
);
const canvasPreview = readFileSync(
  join(root, "components/studio/canvas-preview.tsx"),
  "utf8"
);

assert.match(compose, /export function loadImage/);
assert.match(compose, /startsWith\("blob:"\)/);
assert.match(compose, /startsWith\("data:"\)/);
assert.match(compose, /Could not read the project image/);
assert.match(compose, /canvas\.toBlob/);
assert.match(cutout, /startsWith\("blob:"\)/);
assert.match(exportModal, /getCanvas/);
assert.match(canvasPreview, /aspectRatio:\s*"1 \/ 1"/);
assert.match(canvasPreview, /minHeight:\s*240/);
assert.match(canvasPreview, /PreviewImage/);
assert.doesNotMatch(
  canvasPreview,
  /fillHeight\s*\?\s*"h-full min-h-0/
);

console.log("test-export-image-load: ok");
