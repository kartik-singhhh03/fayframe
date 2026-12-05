/**
 * Demo portfolio gallery inventory + wiring checks (no network).
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const demosDir = join(root, "public", "demos");
const manifestPath = join(root, "lib", "demos", "gallery-manifest.ts");
const galleryPath = join(root, "components", "site", "demo-portfolio-gallery.tsx");
const pagePath = join(root, "app", "page.tsx");
const depthPath = join(root, "components", "site", "product-showcases.tsx");
const eventsPath = join(root, "lib", "analytics", "events.ts");
const cssPath = join(root, "app", "globals.css");

const manifest = readFileSync(manifestPath, "utf8");
const gallery = readFileSync(galleryPath, "utf8");
const page = readFileSync(pagePath, "utf8");
const depth = readFileSync(depthPath, "utf8");
const events = readFileSync(eventsPath, "utf8");
const css = readFileSync(cssPath, "utf8");

const included = [
  "01-wander.webp",
  "02-nature.webp",
  "03-cest-la-vie.webp",
  "04-explore-golden-hour.webp",
  "05-create.webp",
  "06-explore-mountain.webp",
  "07-breathe.webp",
  "create-confidence.webp",
  "grow-among-greenery.webp",
  "inspirational-latte.webp",
  "make-it-urban.webp",
];

/** Masters kept on disk but not used as gallery `src`. */
const masters = [
  "Create Confidence in the City-1.png",
  "Grow Among Greenery-3.png",
  "Inspirational Latte Still Life-2.png",
  "Make It_ Urban Street Style-4.png",
];

const excluded = [
  "hero-source-cream.png",
  "hero-source-cream.webp",
  "hero-subject.png",
  "portrait-olive.jpg",
  "portrait-olive-cutout.png",
  "portrait-olive-cutout.webp",
  "portrait-source.jpg",
  "portrait-cutout.png",
];

for (const file of included) {
  const full = join(demosDir, file);
  assert.equal(existsSync(full), true, `missing included demo: ${file}`);
  assert.ok(statSync(full).size > 1000, `tiny file: ${file}`);
  assert.match(manifest, new RegExp(file.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
}

for (const file of masters) {
  assert.equal(existsSync(join(demosDir, file)), true, `missing master: ${file}`);
  assert.doesNotMatch(
    manifest,
    new RegExp(`src:\\s*"/demos/${file.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`)
  );
}

for (const file of excluded) {
  assert.equal(existsSync(join(demosDir, file)), true, `excluded asset missing on disk: ${file}`);
  assert.doesNotMatch(
    manifest,
    new RegExp(`src:\\s*"/demos/${file.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`)
  );
}

assert.match(page, /DemoPortfolioGallery/);
assert.match(gallery, /role="dialog"/);
assert.match(gallery, /aria-modal="true"/);
assert.match(gallery, /draggable=\{false\}/);
assert.match(gallery, /onContextMenu/);
assert.doesNotMatch(gallery, /download=/i);
assert.doesNotMatch(gallery, /<a[^>]+download/i);

assert.match(depth, /TRUE_DEPTH_DEMO/);
assert.match(depth, /ff-product-frame-natural/);
assert.match(depth, /ff-product-natural-img/);
assert.doesNotMatch(depth, />\s*DEPTH\s*</);
// True Depth visual must not layer the olive process assets; Remove BG may still use them.
const trueDepthBlock = depth.slice(
  depth.indexOf("export function TrueDepthShowcase"),
  depth.indexOf("export function RemoveBgShowcase")
);
assert.doesNotMatch(trueDepthBlock, /portrait-olive/);
assert.match(depth, /portrait-olive\.jpg/); // Remove BG original still present

assert.match(css, /\.ff-pg-grid/);
assert.match(css, /\.ff-product-frame-natural/);
assert.match(css, /object-fit:\s*contain/);

assert.match(events, /demo_gallery_view/);
assert.match(events, /demo_image_open/);
assert.match(events, /demo_image_close/);

assert.match(gallery, /demo_gallery_view/);
assert.match(gallery, /demo_image_open/);
assert.match(gallery, /demo_image_close/);

// Homepage must not mount the removed See it in action section
assert.doesNotMatch(page, /TextBehindShowcase/);
assert.doesNotMatch(page, /text-behind-showcase/);

console.log("test-demo-gallery: ok");
