# Fayframe Performance Optimization Report

**Baseline date:** 2026-12-05 (PageSpeed Insights, production)  
**Scope:** Marketing pages — preserve studio / Remove BG editor behaviour

---

## Baseline (production, pre-this-change-set)

| Surface | Performance | Accessibility | Best Practices | SEO | Agentic Browsing | Field data |
|---|---:|---:|---:|---:|---:|---|
| Mobile homepage | **67** | 95 | 100 | 100 | 2/3 | No Data |
| Desktop homepage | **54** | 95 | 100 | 100 | 2/3 | No Data |

Source: owner-supplied PSI screenshots for `https://fayframe.com/`.

**After scores:** **NOT TESTED** on production until this commit is deployed. Local Lighthouse against Preview/prod is required for honest before/after deltas.

---

## Root causes identified

1. **Hero LCP image served as raw ~860 KB PNG with `unoptimized`**  
   `HeroVisual` used `/demos/hero-source-cream.png` + `unoptimized`, bypassing Next image optimization and forcing a large LCP payload. PSI HTML also showed a preload for that PNG.

2. **Portfolio masters at ~2–3 MB PNG**  
   Four gallery compositions + True Depth showcase pointed at multi‑megabyte PNGs. Even with lazy load, they inflate network and decode cost when scrolled into view (and True Depth is mid-page).

3. **Multiple gallery `priority` tiles**  
   First three gallery items were marked priority, competing with the true LCP hero.

4. **Heavy below-fold client JS**  
   `DemoPortfolioGallery` pulls Framer Motion into the homepage critical path when statically imported.

5. **Homepage remains `force-dynamic`**  
   `SponsorGrid` reads `headers()` for IP country pricing. Documented limitation — not removed in this pass to avoid sponsorship pricing regressions.

6. **Consent-managed GA4 / AdSense / Vercel Analytics**  
   Retained intentionally. Not disabled to inflate lab scores.

---

## Changes implemented

| Change | Detail |
|---|---|
| Hero WebP | `public/demos/hero-source-cream.webp` (~124 KB) + `priority` / `fetchPriority="high"`; removed `unoptimized` |
| Gallery WebP | Marketing `src` → optimized WebP; PNG masters retained on disk |
| True Depth / Remove BG visuals | WebP / Next optimizer (no `unoptimized` on marketing frames) |
| Gallery priority | Only first tile may use priority |
| Dynamic import | Homepage loads `DemoPortfolioGallery` via `next/dynamic` |
| next/image | Prefer `formats: ["image/avif","image/webp"]` |

Approximate payload wins (source → WebP):

| Asset | Before | After |
|---|---:|---:|
| Hero cream | ~860 KB PNG | ~124 KB WebP |
| Create confidence | ~1936 KB PNG | ~68 KB WebP |
| Grow / Latte / Make it | ~2–3 MB PNG | ~90–212 KB WebP |
| Olive cutout | ~761 KB PNG | ~105 KB WebP |

---

## Expected impact (hypothesis — verify after deploy)

- Lower LCP from smaller hero bytes + Next responsive variants.  
- Lower Speed Index / network weight on scroll.  
- Slightly lower TBT if Framer Motion chunk is deferred.  
- Lab score of 100 is **not** a goal; editor / sponsors / analytics remain.

---

## Intentionally unchanged

- Studio / Remove BG WASM & brush pipelines.  
- Consent Mode GA4, AdSense gates, Dodo payments.  
- Homepage `force-dynamic` (sponsor geo headers).  
- Agentic Browsing 2/3 — **NOT TESTED** for remediation (no clear product-safe change without PSI audit detail).

---

## Post-deploy verification checklist

1. [ ] PSI Mobile homepage — record Performance + LCP.  
2. [ ] PSI Desktop homepage — record Performance + LCP.  
3. [ ] PSI `/text-behind-image`, `/remove-background`, `/pricing`.  
4. [ ] Confirm hero network request is WebP/AVIF (or `/_next/image`), not raw 860 KB PNG.  
5. [ ] Spot-check gallery quality on phone.  
6. [ ] Smoke studio upload + export still works.
