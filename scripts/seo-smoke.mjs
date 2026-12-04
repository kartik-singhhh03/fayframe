import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const siteTs = readFileSync(join(root, "lib/seo/site.ts"), "utf8");
const robotsTs = readFileSync(join(root, "app/robots.ts"), "utf8");
const sitemapTs = readFileSync(join(root, "app/sitemap.ts"), "utf8");

assert.match(siteTs, /\/remove-background/);
assert.match(siteTs, /\/text-behind-image/);
assert.match(robotsTs, /sitemap/);
assert.match(robotsTs, /\/studio/);
assert.match(sitemapTs, /PUBLIC_ROUTES/);
assert.doesNotMatch(sitemapTs, /\/studio/);
assert.doesNotMatch(siteTs, /path: "\/studio"/);

console.log("seo-smoke: ok");
