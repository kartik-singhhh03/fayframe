# Fayframe Bing Indexability & Image Alt SEO Report

**Date:** 2026-12-05  
**Branch:** `fayframe/text-behind-mvp`  
**Evidence:** Bing Webmaster URL Inspection of `http://fayframe.com/` + live production probes

---

## Exact Bing “Indexing allowed: NO” root cause

| Fact | Result |
|---|---|
| URL Bing inspected | **`http://fayframe.com/`** (HTTP) |
| HTTP response (no follow) | **`308 Permanent Redirect`** → `https://fayframe.com/` |
| HTTP body | Plain redirect text — **no HTML**, so **no meta robots / no canonical** |
| Bing fields | Crawl allowed YES · Fetch SUCCESSFUL · **Indexing allowed NO** · **Canonical --** |

**Conclusion:** Bing evaluated the **HTTP redirect URL**, which is not an indexable document. That is expected. It is **not** caused by a homepage `noindex` in current production HTML.

### Live HTTPS homepage (probed 2026-12-05)

| Check | Result |
|---|---|
| `https://fayframe.com/` | HTTP 200 |
| `<meta name="robots">` | `index, follow` |
| `<link rel="canonical">` | `https://fayframe.com` |
| `X-Robots-Tag` header | **absent** |
| HTML contains `noindex` | **false** |
| `/studio` robots | `noindex, follow, nocache` (intentional) |

### Secondary SEO issue found

| Issue | Detail |
|---|---|
| `https://www.fayframe.com/` | Was **`307 Temporary Redirect`** to apex (weak for consolidating signals) |

**Code fix:** `vercel.json` permanent (`308`-class) redirect `www.fayframe.com` → `https://fayframe.com/:path*`.

---

## Before / after (robots & canonical)

| Surface | Before (Bing HTTP inspect / www) | After (code + HTTPS truth) |
|---|---|---|
| `http://fayframe.com/` | 308 redirect, no HTML canonical | Unchanged redirect (correct); **inspect HTTPS** |
| `https://fayframe.com/` | Already `index, follow` + canonical | Reinforced: root layout default `robots.index=true`, page `buildPageMetadata`, `googleBot` |
| www host | Temporary 307 | Permanent redirect in `vercel.json` |
| `/advertise/status` | robots.txt disallow only | **Layout `noindex`** added |
| Private routes | Studio/account/pay noindex | Retained + `googleBot` noindex |

**Important:** Code/tests passing ≠ Bing has reclassified the URL. Owner must redeploy, then URL-inspect **`https://fayframe.com/`** (not HTTP).

---

## Files changed (this task)

- `vercel.json` — permanent www → apex
- `app/layout.tsx` — default indexable robots + root canonical
- `lib/seo/site.ts` — `googleBot` index/follow on public metadata
- `app/advertise/status/layout.tsx` — noindex
- `app/studio/layout.tsx`, `app/account/layout.tsx`, `app/advertise/pay/layout.tsx` — googleBot noindex
- `components/site/hero-visual.tsx` — descriptive LCP alt; decorative aria-hidden scoped
- `components/site/product-showcases.tsx`, `text-behind-showcase.tsx`, `demo-portfolio-gallery.tsx`, `site-header.tsx`
- `lib/demos/gallery-manifest.ts`, `lib/editor/samples.ts`
- `scripts/seo-smoke.mjs`, `scripts/test-image-alt-seo.mjs`, `package.json`
- This report

Consent / GA4 / Dodo / AdSense / auth — **not modified**.

---

## Image alt audit

| Category | Handling |
|---|---|
| Hero LCP | Descriptive alt (cream knit portrait + Behind you typography) |
| Gallery compositions | Unique descriptive alts in manifest (≥40 chars, no filenames) |
| True Depth / Remove BG | Specific before/after alts |
| Gallery dialog placeholder | `alt=""` (button `aria-label` provides name) |
| Brand SVG logo | Text wordmark + `aria-label="Fayframe"`; header link `Fayframe home` |
| Account avatar | Intentional `alt=""` (decorative beside name) |
| Editor canvas / admin | App UI — not marketing SEO targets; left functional |

**Filenames:** Marketing already on WebP (`hero-source-cream.webp`, gallery webps). PNG masters retained; **not** renamed to avoid breaking asset references.

Totals (marketing-focused):

| Metric | Count |
|---|---:|
| Unique gallery/manifest descriptive alts | ≥11 |
| Missing required marketing alts after fix | 0 (asserted by `test-image-alt-seo`) |
| Intentional empty alts (decorative / placeholder) | Kept |

---

## Sitemap & robots

Production sitemap uses `https://fayframe.com…` only; excludes studio/account/admin/API.  
robots.txt allows public routes; disallows private; training bots still denied.

---

## Automated tests

| Command | Expected |
|---|---|
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| `npm test` (incl. seo-smoke + image-alt) | PASS |
| `npm run build` | PASS |

---

## Remaining limitations

1. Bing must re-inspect **HTTPS** after deploy — do not claim indexing success from code alone.  
2. Prefer a **Domain** property or HTTPS URL-prefix in Bing, not HTTP-only.  
3. Homepage remains `force-dynamic` (sponsor geo) — unrelated to robots.  
4. Agentic Browsing / PSI after-scores not re-measured in this task.  
5. Unrelated consent WIP left unstaged.
