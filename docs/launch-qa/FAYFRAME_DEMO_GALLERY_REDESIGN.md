# Fayframe Demo Gallery Redesign

Date: 2026-12-05  
Branch: local work on `fayframe/text-behind-mvp` (not auto-committed)

## Summary

Homepage Text Behind Image marketing now includes an editorial masonry portfolio (`Explore what's possible`) built from finished compositions in `public/demos`, with Framer Motion shared-layout expand/close, typed metadata, consent-gated analytics hooks, and an uncropped True Depth product visual.

## Demo asset inventory

| Filename | Dims | Ratio | Size | Format | Role | Portfolio |
| --- | --- | --- | --- | --- | --- | --- |
| `01-wander.webp` | 517×969 | 0.534 | 128 KB | webp | Standalone composition | Included |
| `02-nature.webp` | 476×556 | 0.856 | 94 KB | webp | Standalone composition | Included |
| `03-cest-la-vie.webp` | 439×556 | 0.790 | 52 KB | webp | Standalone composition | Included |
| `04-explore-golden-hour.webp` | 439×387 | 1.134 | 31 KB | webp | Standalone composition | Included |
| `05-create.webp` | 482×387 | 1.245 | 36 KB | webp | Standalone composition | Included |
| `06-explore-mountain.webp` | 487×456 | 1.068 | 49 KB | webp | Standalone composition | Included |
| `07-breathe.webp` | 484×456 | 1.061 | 41 KB | webp | Standalone composition | Included |
| `Create Confidence in the City-1.png` | 1086×1448 | 0.750 | 1936 KB | png | Standalone composition | Included (+ True Depth) |
| `Grow Among Greenery-3.png` | 1086×1448 | 0.750 | 2005 KB | png | Standalone composition | Included |
| `Inspirational Latte Still Life-2.png` | 1086×1448 | 0.750 | 2064 KB | png | Standalone composition | Included |
| `Make It_ Urban Street Style-4.png` | 1024×1536 | 0.667 | 2914 KB | png | Standalone composition | Included |
| `hero-source-cream.png` | 819×784 | 1.045 | 860 KB | png | Hero source | Excluded |
| `hero-subject.png` | 819×784 | 1.045 | 919 KB | png | Hero cutout | Excluded |
| `portrait-olive.jpg` | 1600×2400 | 0.667 | 309 KB | jpg | Before/after + Remove BG source | Excluded from gallery |
| `portrait-olive-cutout.png` | 1600×2400 | 0.667 | 761 KB | png | Cutout layer | Excluded from gallery |
| `portrait-source.jpg` | 1600×2400 | 0.667 | 257 KB | jpg | Unedited source | Excluded |
| `portrait-cutout.png` | 1600×2400 | 0.667 | 550 KB | png | Cutout only | Excluded |
| `LICENSE.txt` | — | — | — | text | Licence notes | Excluded |

### Included (11)

All finished text-behind compositions with visible typography and a clear foreground subject. No contact sheets, browser chrome, or editing UI.

### Excluded (with reasons)

- Hero source/cutout pair: homepage hero layers, not portfolio art.
- Portrait olive / source / cutouts: process assets for **Remove Background**; no finished typography.
- `LICENSE.txt`: documentation only.

Originals under `public/demos` were not renamed or deleted.

### Licence note

`LICENSE.txt` documents Unsplash photographer Michael Dam for the portrait/hero pipeline assets. The numbered WebP demos and four named PNG compositions were supplied as local marketing demos and are **not** covered by that Unsplash note. Confirm rights before public redistribution beyond this product site. No silent stock substitutions were made.

## Gallery layout implementation

- Component: `components/site/demo-portfolio-gallery.tsx`
- Metadata: `lib/demos/gallery-manifest.ts`
- Styles: `.ff-pg-*` in `app/globals.css`
- Mounted on homepage after the hero (`app/page.tsx`). The former **See it in action** before/after section was removed.

Responsive CSS Grid:

- Mobile: single column, natural aspect ratios
- ≥640px: 6-column spans
- ≥1024px: 12-column asymmetric spans (`narrow` / `mid` / `wide` / `feature`) driven by measured ratios

Cards use `object-fit: contain`, rounded corners, soft elevation, subtle hover zoom, and a `View composition` hint (always lightly visible on touch devices).

## Modal animation

- Existing dependency: `framer-motion` (`LayoutGroup` + `layoutId` shared frame)
- Opening: card frame morphs into dialog media; backdrop dims; copy fades/slides in
- Closing: Escape, backdrop click, or close control; shared layout returns to the masonry slot; focus restores to the opening card
- Dialog semantics: `role="dialog"`, `aria-modal="true"`, labelled title, described copy, focus trap, body scroll lock
- `prefers-reduced-motion`: spring duration forced to `0`

Fix applied during QA: do not leave `opacity: 0` on the shared-layout source (that blanked the expanded image). Active cards use a hidden placeholder without `layoutId`.

## Descriptive metadata

Every included item has stable `id`, `src`, title, description, typography note, category, alt text, dimensions, format, bytes, aspect ratio, and layout span. Descriptions discuss composition and type layering only — no invented personal facts.

## Image protection limitations

Implemented friction:

- Click opens presentation (no download UI / download anchors)
- `draggable={false}`, drag-start prevented, context menu suppressed on gallery artwork
- No raw `/demos/...` links in the dialog

**Limitation:** browsers can still save via DevTools, network, or screenshots. Absolute download prevention is not claimed.

## True-depth section image replacement

- File: `components/site/product-showcases.tsx` → `TrueDepthShowcase`
- Asset: `Create Confidence in the City-1.png` via `TRUE_DEPTH_DEMO`
- Presentation: `.ff-product-frame-natural` + `width: 100%` / `height: auto` / `object-fit: contain`
- Fake layered `DEPTH` overlay + olive cutout removed from this section
- Heading, benefit list, and CTA preserved
- Full CREATE letterforms and subject remain visible (verified screenshot + e2e)

## See it in action

Removed from the homepage (only that section). Component file may remain unused; Remove Background still uses olive process assets. Gallery popup was tightened for phone (smaller dialog, tighter image padding, stacked layout).

## Analytics / privacy

Added consent-gated events in `lib/analytics/events.ts`:

- `demo_gallery_view` (IntersectionObserver once, `item_count` only)
- `demo_image_open` / `demo_image_close` (`composition_id`, optional `category`)

Fired only through existing `track()` → requires analytics consent. No image URLs, filenames as free text, or PII parameters.

## Screenshots

Under `docs/launch-qa/screenshots/`:

- `demo-gallery-desktop-1440.png`
- `demo-gallery-expanded-desktop.png`
- `demo-gallery-mobile-320.png`
- `demo-gallery-mobile-360.png`
- `demo-gallery-mobile-390.png`
- `true-depth-desktop-uncropped.png`

## Test results

| Check | Result |
| --- | --- |
| `node scripts/test-demo-gallery.mjs` | PASS |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS (pre-existing unrelated warnings only) |
| `npm run build` | PASS |
| `npm test` (includes demo gallery script) | PASS |
| Playwright `e2e/demo-portfolio-gallery.spec.ts` (chromium) | 4/4 PASS |

E2E coverage: 11 cards render, expand/close/Escape/backdrop, no download links, dialog image loads, mobile reflow without horizontal overflow, true-depth `object-fit: contain` + portrait box, before/after toggle intact.

## Remaining issues

1. **Licence clarity** for the 11 portfolio files should be confirmed for long-term public use (see note above).
2. Large PNG demos (~2–3 MB) rely on Next.js Image optimization at request time; optional offline WebP derivatives could reduce first decode cost further.
3. Additional viewport screenshots at 430 / 768 / 1024 / 1280 / 1920 were not batch-captured; layout CSS targets those breakpoints and e2e covers 320–390 + 1440.
4. Changes are local only — no commit/push/deploy performed per instructions.
