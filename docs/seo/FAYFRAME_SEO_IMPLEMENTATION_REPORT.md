# Fayframe SEO Implementation Report

**Date:** 2026-12-05  
**Branch:** `fayframe/text-behind-mvp`  
**Scope:** Global SEO + verification files + marketing performance  
**No ranking or citation promises.**

---

## Implemented in code

| Item | Location |
|---|---|
| Canonical PUBLIC_ROUTES inventory | `lib/seo/site.ts` |
| Page metadata builder | `buildPageMetadata` |
| robots.txt (AI search allow / training deny) | `app/robots.ts` |
| sitemap.xml from PUBLIC_ROUTES | `app/sitemap.ts` |
| Organization / WebSite / FAQ / SoftwareApplication / Breadcrumb helpers | `lib/seo/jsonld.ts` |
| Homepage FAQ + SoftwareApplication JSON-LD | `app/page.tsx` |
| Studio noindex, follow | `app/studio/layout.tsx` |
| Transparent background landing | `app/transparent-background/` |
| Planned i18n helpers (EN only published) | `lib/seo/i18n.ts` |
| llms.txt + llms-full.txt | `public/` |
| Google HTML verification | `public/googled369f7a9a1c3dda9.html` |
| Bing XML verification | `public/BingSiteAuth.xml` |
| Hero + gallery WebP / LCP fixes | `components/site/hero-visual.tsx`, `lib/demos/gallery-manifest.ts`, demos |
| SEO smoke (incl. verification files) | `scripts/seo-smoke.mjs` |
| Docs suite | `docs/seo/*` |

## Verified locally

| Check | Result |
|---|---|
| Google verification file body | PASS |
| BingSiteAuth.xml token preserved | PASS |
| Typecheck / lint / `npm test` / production build | Recorded in final commit QA |
| seo-smoke | Inventory, robots agents, no AggregateRating, verification files, docs |

## Verified on Preview

Pending deploy of this change set.

## Verified on Production

| Item | Notes |
|---|---|
| Prior PSI SEO 100 / BP 100 | Owner screenshots Dec 5 |
| Prior Rich Results “No items” | Expected for Org/WebSite-only; FAQ markup not yet live |
| Bing XML 404 | Confirmed by owner screenshot — fixed in repo, needs deploy |
| This change set live | **Not until deploy** |
| Google/Bing Verify click | **Requires owner** |
| Indexing | **Not claimed** |

## Requires Google account action

HTML Verify → sitemap submit → URL inspections. See checklist.

## Requires Bing account action

Verify `fayframe.com` with BingSiteAuth.xml → sitemap. Do not rely on SnapText Vercel property alone.

## Requires translated content

All non-English locales remain **planned**.

## Requires future monitoring

- Search Console indexing & CWV  
- Post-deploy PSI vs baseline 67 mobile / 54 desktop  
- AI crawler policy vendor updates  
- Content roadmap P1 guides with original screenshots  

## Explicitly unchanged (safety)

- Dodo Payments / checkout gates  
- Supabase auth  
- Consent / GA4 measurement ID & instrumentation  
- AdSense permissions  
- Sponsorship billing logic / geo SponsorGrid behaviour  
- Production database  

## Success criteria mapping

1. Technical SEO foundation — improved  
2. Sitemap current — yes (code)  
3. Robots policy — yes (incl. AI search)  
4. Canonicals — yes via builder  
5. Structured data — expanded, no fake ratings  
6. Search-friendly product pages — yes + transparent-background  
7. International-ready architecture — planned helpers, EN only live  
8. AI crawler policy — documented + robots  
9. llms.txt — maintained  
10. GSC/Bing checklist + verification files — yes  
11. Content roadmap — documented  
12. Automated SEO tests — seo-smoke expanded  
13. Performance foundation — hero/gallery WebP + deferred gallery  
14. Product regression — editor/billing/consent untouched in this commit scope  
