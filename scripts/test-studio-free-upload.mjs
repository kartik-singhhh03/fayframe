/**
 * Unit checks for free upload vs generation gating and NaN-safe quota display.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function safeImagesGenerated(profile) {
  const raw = profile?.images_generated;
  if (typeof raw === "number" && Number.isFinite(raw) && raw >= 0) {
    return Math.floor(raw);
  }
  if (typeof raw === "string" && raw.trim() !== "") {
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 0) return Math.floor(n);
  }
  return 0;
}

const FREE_GENERATION_LIMIT = 2;

function freeGenerationsRemaining(profile, isPro = false) {
  if (isPro || profile?.paid) return Number.POSITIVE_INFINITY;
  return Math.max(0, FREE_GENERATION_LIMIT - safeImagesGenerated(profile));
}

function canRunFreeGeneration(profile, isPro = false) {
  if (isPro || profile?.paid) return true;
  return freeGenerationsRemaining(profile, false) > 0;
}

function formatFreeGenerationsLeft(profile, options = {}) {
  if (options.loading) return "Checking free allowance…";
  if (options.error) return "Couldn’t load free allowance — retry shortly";
  if (options.isPro || profile?.paid) return "Pro · unlimited generations";
  const remaining = freeGenerationsRemaining(profile, false);
  if (!Number.isFinite(remaining) || Number.isNaN(remaining)) {
    return "Free allowance unavailable";
  }
  return `${remaining} free generation${remaining === 1 ? "" : "s"} left`;
}

// NaN / undefined / null never poison display or gates
assert.equal(safeImagesGenerated({ images_generated: undefined }), 0);
assert.equal(safeImagesGenerated({ images_generated: null }), 0);
assert.equal(safeImagesGenerated({ images_generated: "x" }), 0);
assert.equal(safeImagesGenerated({ images_generated: NaN }), 0);
assert.equal(safeImagesGenerated({ images_generated: 1 }), 1);

assert.equal(canRunFreeGeneration({ images_generated: undefined }, false), true);
assert.equal(canRunFreeGeneration({ images_generated: 0 }, false), true);
assert.equal(canRunFreeGeneration({ images_generated: 1 }, false), true);
assert.equal(canRunFreeGeneration({ images_generated: 2 }, false), false);
assert.equal(canRunFreeGeneration({ images_generated: 2 }, true), true);

assert.equal(formatFreeGenerationsLeft({ images_generated: undefined }), "2 free generations left");
assert.equal(formatFreeGenerationsLeft({ images_generated: 1 }), "1 free generation left");
assert.equal(formatFreeGenerationsLeft({ images_generated: 2 }), "0 free generations left");
assert.doesNotMatch(formatFreeGenerationsLeft({ images_generated: undefined }), /NaN/);
assert.match(formatFreeGenerationsLeft(null, { loading: true }), /Checking/);

// Upload must not be gated in studio source
const studioSrc = fs.readFileSync(path.join(root, "app/studio/page.tsx"), "utf8");
assert.match(studioSrc, /handleUploadClick|openPhotoPicker|PhotoSourceSheet/);
assert.doesNotMatch(
  studioSrc,
  /const handleUpload = \(\) => \{\s*if \(currentUser\.paid/
);
assert.match(studioSrc, /galleryInputRef/);
assert.match(studioSrc, /cameraInputRef/);
assert.match(studioSrc, /capture=["']environment["']/);
assert.match(studioSrc, /normalizeProfile/);
assert.match(studioSrc, /canRunFreeGeneration/);

// Gallery input must not force capture
assert.match(studioSrc, /ref=\{galleryInputRef\}[\s\S]*?accept=/);
const galleryBlock = studioSrc.slice(
  studioSrc.indexOf("galleryInputRef"),
  studioSrc.indexOf("cameraInputRef")
);
assert.doesNotMatch(galleryBlock, /capture=/);

console.log("test-studio-free-upload: ok");
