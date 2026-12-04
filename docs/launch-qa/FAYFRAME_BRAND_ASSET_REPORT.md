# Fayframe — Brand identity & marketing asset report

**Date:** 4 December 2026
**Status:** Implemented

## Identity preserved

- Geometric square mark with champagne offset shadow (matches historic `.ff-brand-mark`).
- Wordmark spelling: **Fayframe**.
- Palette: forest `#0C3410`, warm ivory `#FAF9F5` / `#E9EAE1`, sage `#7D8472` / `#626B58`, champagne `#BDA77D`.
- Personality: premium, minimal, creator-focused — no reinvented mascot or unrelated logo system.

## Directories

```
public/brand/
  logo/     SVG + PNG lockups
  icons/    Favicon set
  app/      1024 and PWA/listing icons
  social/   IG / X / LinkedIn
  ads/      Display ads + source art
  og/       Open Graph 1200×630
  README.md
```

Rebuild: `npm run build:brand`

## Logo assets

| Asset | Result |
| --- | --- |
| logo-horizontal.svg/png | PASS |
| logo-stacked.svg/png | PASS |
| logo-symbol.svg/png | PASS |
| logo-light.svg/png | PASS |
| logo-dark.svg/png | PASS |

## Favicon / browser icons

| Asset | Result |
| --- | --- |
| favicon.svg | PASS → `/favicon.svg` |
| favicon.ico | PASS → `/favicon.ico`, `app/favicon.ico` |
| 16 / 32 PNG | PASS |
| apple-touch-icon 180 | PASS → `/apple-touch-icon.png`, `app/apple-icon.png` |
| android-chrome 192 / 512 | PASS |
| `app/icon.png` | PASS (192) |
| `app/manifest.ts` | PASS → `/manifest.webmanifest` |

## App wiring

| Surface | Change |
| --- | --- |
| `components/site/brand-logo.tsx` | Inline SVG mark + wordmark (`currentColor`) |
| Site header / studio / remove-bg / homepage footer | Uses `BrandLogo` |
| `app/layout.tsx` | Icons, Apple icon, OG + Twitter image `/og-image.png`, manifest |
| Theme color | `#FAF9F5` preserved |

## Marketing creatives

Concepts (headlines as specified; no fake testimonials, counts, awards, or unverified prices):

| Concept | Headline |
| --- | --- |
| A Text Behind | Put bold text behind any image. |
| B Remove BG | Remove backgrounds. Keep the creativity. |
| C Pro | Unlock your creative toolkit. |
| D Brand | Make every frame stand out. |

Formats per concept: IG 1080×1350 / 1080×1080 / 1080×1920, X 1600×900, LinkedIn 1200×627, ads 1200×628, OG 1200×630.

Product photos composed from `public/demos/*`. Generative source art stored as `public/brand/ads/source-art-*.jpg`.

## Verification checklist

| Check | Result |
| --- | --- |
| `GET /favicon.ico` | **PASS** (200) |
| `GET /favicon.svg` | **PASS** (200) |
| `GET /apple-touch-icon.png` | **PASS** (200) |
| `GET /android-chrome-192x192.png` | **PASS** (200) |
| `GET /android-chrome-512x512.png` | **PASS** (200) |
| `GET /manifest.webmanifest` | **PASS** (200) |
| `GET /og-image.png` | **PASS** (200) |
| `GET /brand/logo/logo-horizontal.svg` | **PASS** (200) |
| `GET /brand/social/ig-square-brand.png` | **PASS** (200) |
| Brand SVG sources retained | PASS |
| Typecheck | **PASS** |
| Lint | **PASS** (pre-existing unrelated warnings) |
| Unit tests | **PASS** |
| Production build | **PASS** |

Note: `app/favicon.ico` is intentionally omitted; Next serves `public/favicon.ico` plus `app/icon.png` / `app/apple-icon.png`.

## Remaining notes

- Header scroll still recolors via `currentColor` on the inline logo.
- Social PNGs are export-ready; refine copy in design tools using the SVG sources if needed.
- Do not replace brand mark with unrelated iconography without a deliberate identity refresh.
