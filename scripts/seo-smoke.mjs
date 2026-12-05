/**
 * SEO regression smoke — inventory, robots, sitemap, structured helpers, llms.
 * Does not claim Google/Bing indexing occurred.
 */
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

const siteTs = read("lib/seo/site.ts");
const robotsTs = read("app/robots.ts");
const sitemapTs = read("app/sitemap.ts");
const jsonldTs = read("lib/seo/jsonld.ts");
const i18nTs = read("lib/seo/i18n.ts");
const layoutTs = read("app/layout.tsx");
const studioLayout = read("app/studio/layout.tsx");
const accountLayout = read("app/account/layout.tsx");

// Public inventory
for (const path of [
  "/",
  "/text-behind-image",
  "/remove-background",
  "/transparent-background",
  "/pricing",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
  "/how-to-use-text-behind-image",
  "/how-to-remove-background",
  "/advertise",
  "/advertise/terms",
  "/advertise/refund-policy",
]) {
  assert.match(siteTs, new RegExp(`path:\\s*"${path.replace(/\//g, "\\/")}"`));
}

assert.doesNotMatch(siteTs, /path:\s*"\/studio"/);
assert.doesNotMatch(siteTs, /path:\s*"\/account"/);
assert.doesNotMatch(siteTs, /path:\s*"\/admin"/);
assert.match(siteTs, /NOINDEX_PREFIXES/);
assert.match(siteTs, /buildPageMetadata/);

// Robots
assert.match(robotsTs, /sitemap/);
assert.match(robotsTs, /\/studio/);
assert.match(robotsTs, /OAI-SearchBot/);
assert.match(robotsTs, /Claude-SearchBot/);
assert.match(robotsTs, /Claude-User/);
assert.match(robotsTs, /GPTBot/);
assert.match(robotsTs, /ClaudeBot/);
assert.match(robotsTs, /disallow:\s*\[\s*"\/"\s*\]/);
assert.match(robotsTs, /\/transparent-background/);
assert.match(robotsTs, /llms\.txt/);

// Sitemap uses PUBLIC_ROUTES only
assert.match(sitemapTs, /PUBLIC_ROUTES/);
assert.doesNotMatch(sitemapTs, /\/studio/);
assert.match(sitemapTs, /isNoindexPath/);

// Structured data helpers — no fake AggregateRating
assert.match(jsonldTs, /organizationJsonLd/);
assert.match(jsonldTs, /websiteJsonLd/);
assert.match(jsonldTs, /softwareApplicationJsonLd/);
assert.match(jsonldTs, /faqPageJsonLd/);
assert.match(jsonldTs, /breadcrumbJsonLd/);
assert.doesNotMatch(jsonldTs, /AggregateRating/);
assert.doesNotMatch(jsonldTs, /reviewCount/);

// i18n planned only
assert.match(i18nTs, /status:\s*"planned"/);
assert.match(i18nTs, /publishedLocales/);

// Layout JSON-LD + lang
assert.match(layoutTs, /organizationJsonLd/);
assert.match(layoutTs, /websiteJsonLd/);
assert.match(layoutTs, /lang="en"/);

// Public default indexable; private layouts noindex
assert.match(layoutTs, /robots:\s*\{[\s\S]*index:\s*true/);
assert.match(layoutTs, /alternates:\s*\{[\s\S]*canonical:\s*site/);
assert.match(siteTs, /index:\s*true/);
assert.match(siteTs, /googleBot:\s*\{[\s\S]*index:\s*true/);
assert.match(read("app/page.tsx"), /buildPageMetadata\("\/"\)/);

// Studio / account / pay / status noindex, follow policy
assert.match(studioLayout, /index:\s*false/);
assert.match(studioLayout, /follow:\s*true/);
assert.match(accountLayout, /index:\s*false/);
assert.match(read("app/advertise/pay/layout.tsx"), /index:\s*false/);
assert.match(read("app/advertise/status/layout.tsx"), /index:\s*false/);

// Canonical host helpers always HTTPS production origin
assert.match(read("lib/app-base-url.ts"), /https:\/\/fayframe\.com/);
assert.match(read("vercel.json"), /www\.fayframe\.com/);
assert.match(read("vercel.json"), /"permanent":\s*true/);

// Pricing metadata via layout (page is client)
assert.match(read("app/pricing/layout.tsx"), /buildPageMetadata\("\/pricing"\)/);
assert.match(read("app/advertise/pay/layout.tsx"), /index:\s*false/);

// Transparent background page exists with FAQ + direct answer
const transparent = read("app/transparent-background/page.tsx");
assert.match(transparent, /Direct answer/);
assert.match(transparent, /FAQPage|faqPageJsonLd/);
assert.doesNotMatch(transparent, /#1|number one|guaranteed ranking/i);

// llms.txt
assert.ok(existsSync(join(root, "public/llms.txt")));
assert.ok(existsSync(join(root, "public/llms-full.txt")));
const llms = read("public/llms.txt");
assert.match(llms, /fayframe\.com/);
assert.match(llms, /text-behind-image/);
assert.match(llms, /remove-background/);
assert.doesNotMatch(llms, /DODO_|API_SECRET|supabase/i);

// Search Console / Bing Webmaster root verification files
const googleVerify = "public/googled369f7a9a1c3dda9.html";
const bingVerify = "public/BingSiteAuth.xml";
assert.ok(existsSync(join(root, googleVerify)), "missing Google HTML verification file");
assert.ok(existsSync(join(root, bingVerify)), "missing BingSiteAuth.xml");
assert.equal(
  read(googleVerify).trim(),
  "google-site-verification: googled369f7a9a1c3dda9.html"
);
assert.match(read(bingVerify), /<users>/);
assert.match(read(bingVerify), /6562A34F64DEC3955E97FC92DE7EC56A/);
assert.doesNotMatch(read("next.config.mjs"), /googled369f7a9a1c3dda9|BingSiteAuth/);
assert.equal(existsSync(join(root, "middleware.ts")), false);
assert.equal(existsSync(join(root, "middleware.js")), false);

// Docs suite present
for (const doc of [
  "docs/seo/FAYFRAME_GLOBAL_SEO_AUDIT.md",
  "docs/seo/FAYFRAME_AI_CRAWLER_POLICY.md",
  "docs/seo/FAYFRAME_INTERNATIONAL_SEO_PLAN.md",
  "docs/seo/FAYFRAME_GLOBAL_CONTENT_STRATEGY.md",
  "docs/seo/FAYFRAME_SEARCH_ENGINE_SUBMISSION_CHECKLIST.md",
  "docs/seo/FAYFRAME_SEO_IMPLEMENTATION_REPORT.md",
  "docs/seo/FAYFRAME_PERFORMANCE_OPTIMIZATION_REPORT.md",
  "docs/seo/FAYFRAME_VERIFICATION_FILE_REPORT.md",
]) {
  assert.ok(existsSync(join(root, doc)), `missing ${doc}`);
}

console.log("seo-smoke: ok");
