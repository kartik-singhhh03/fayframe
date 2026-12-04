# Fayframe brand assets

Original Fayframe identity kit — geometric square mark + wordmark.
Palette: forest `#0C3410`, ivory `#FAF9F5` / `#E9EAE1`, sage `#7D8472`, champagne `#BDA77D`.

Rebuild rasters: `node scripts/build-brand-assets.mjs`

## logo/

| File | Purpose |
| --- | --- |
| `logo-symbol.svg` / `.png` | Mark only (transparent) |
| `logo-horizontal.svg` / `.png` | Mark + Fayframe wordmark |
| `logo-stacked.svg` / `.png` | Stacked lockup + tagline |
| `logo-dark.svg` / `.png` | Forest mark for light backgrounds |
| `logo-light.svg` / `.png` | Ivory mark for dark backgrounds |

## icons/

| File | Size | Purpose |
| --- | --- | --- |
| `favicon.svg` | vector | Modern browsers |
| `favicon.ico` | 16/32/48 | Legacy / `app/favicon.ico` |
| `favicon-16x16.png` | 16 | Explicit PNG |
| `favicon-32x32.png` | 32 | Explicit PNG |
| `apple-touch-icon.png` | 180 | iOS home screen |
| `android-chrome-192x192.png` | 192 | PWA / Android |
| `android-chrome-512x512.png` | 512 | PWA splash / store |

Public copies: `/favicon.ico`, `/favicon.svg`, `/apple-touch-icon.png`, `/android-chrome-*.png`

## app/

Square app icons: `app-icon-1024.png`, iOS / Android / PWA / listing variants, plus 180–512 intermediates.

## og/

Open Graph 1200×630 creatives (`og-default`, textbehind, removebg, pro).
Site default published as `/og-image.png`.

## social/

| Pattern | Dimensions |
| --- | --- |
| `ig-feed-portrait-*.png` | 1080×1350 |
| `ig-square-*.png` | 1080×1080 |
| `ig-story-*.png` | 1080×1920 |
| `x-*-1600x900.png` | 1600×900 |
| `linkedin-*-1200x627.png` | 1200×627 |

Concepts: `textbehind`, `removebg`, `pro`, `brand`.

## ads/

Display-ready 1200×628 PNGs per concept + `source-art-*.jpg` generative backgrounds (no fake claims).

## Licence note

Brand SVGs/PNGs are original Fayframe artwork. Demo product photos used in creatives live under `public/demos/` — see that folder’s licence. Do not add third-party trademarks to these files.
