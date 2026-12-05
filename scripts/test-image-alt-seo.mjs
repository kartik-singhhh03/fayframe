/**
 * Marketing image alt-text SEO audit (source-level).
 * Ensures public demo/manifest alts are specific; decorative empties intentional.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

const hero = read("components/site/hero-visual.tsx");
assert.match(
  hero,
  /alt="Studio portrait of a woman in a cream knit sweater[^"]+"/
);
assert.doesNotMatch(hero, /className="ff-hero-visual"\s+aria-hidden/);
assert.match(hero, /fetchPriority="high"/);
assert.match(hero, /priority/);

const showcases = read("components/site/product-showcases.tsx");
assert.match(showcases, /Original outdoor portrait before background removal/);
assert.match(
  showcases,
  /Portrait subject isolated on a transparent checkerboard background/
);
assert.doesNotMatch(showcases, /alt="Original photo before background removal"/);

const manifest = read("lib/demos/gallery-manifest.ts");
const alts = [...manifest.matchAll(/alt:\s*"([^"]+)"/g)].map((m) => m[1]);
assert.ok(alts.length >= 11, `expected gallery + true-depth alts, got ${alts.length}`);
const seen = new Map();
for (const alt of alts) {
  assert.ok(alt.length >= 40, `alt too short: ${alt}`);
  assert.doesNotMatch(alt, /\.(png|jpg|webp|jpeg)$/i);
  assert.doesNotMatch(alt, /^(image|photo|picture)$/i);
  const prev = seen.get(alt) || 0;
  seen.set(alt, prev + 1);
}
for (const [alt, count] of seen) {
  assert.equal(count, 1, `duplicate alt across items: ${alt}`);
}

const gallery = read("components/site/demo-portfolio-gallery.tsx");
assert.match(gallery, /alt=\{item\.alt\}/);
assert.match(gallery, /alt=\{active\.alt\}/);
// Placeholder while dialog open may use empty alt (button has aria-label)
assert.match(gallery, /ff-pg-frame-placeholder[\s\S]*alt=""/);

const header = read("components/site/site-header.tsx");
assert.match(header, /aria-label="Fayframe home"/);

const webps = [
  "public/demos/hero-source-cream.webp",
  "public/demos/create-confidence.webp",
  "public/demos/portrait-olive-cutout.webp",
];
for (const rel of webps) {
  assert.ok(existsSync(join(root, rel)), `missing ${rel}`);
}

console.log(`test-image-alt-seo: ok (${alts.length} unique descriptive alts)`);
