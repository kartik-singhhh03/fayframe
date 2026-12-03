# Text Behind — Final QA Report

**Branch:** `fayframe/text-behind-mvp`  
**Product scope:** Text Behind Image only  
**Date:** 2026-12-04  

This report records MVP polish acceptance. A green production build alone is **not** launch-ready (see Go / No-Go).

---

## Phase 1 — Audit (user-facing)

| Area | Finding | Status |
|------|---------|--------|
| Core compose order | bg → behind text → cutout → front text | Pass |
| Segmentation | `@imgly/background-removal` unchanged | Pass (preserved) |
| Secondary tools | Pop-Out / Poster gated off via `FEATURES` | Pass |
| Image framing | Zoom / pan / crop / reset / before-after missing previously | Fixed |
| Presets | Names / layer depth / spacing incomplete vs brief | Fixed (8 styles) |
| Export | Shared `composeScene` + cover-fit sizes | Pass (code path) |
| Mobile | Overflow / sticky export / canvas height | Improved |
| Privacy / Terms pages | Not shipped as routes | Open — launch blocker for ads/billing regions |
| AGPL / IMG.LY | Documented; not commercially cleared as proprietary | Documented |

---

## Phase 2 — Image editing

Controls under the canvas:

- Zoom (1–3×)
- Pan X / Y
- Crop top / bottom / left / right (0–0.3)
- Reset position
- Before / after (hides typography + cutout)

**Alignment rule:** `imageViewport` is applied identically to original and cutout in preview CSS and in `composeScene` / `exportTextBehind`.

| Check | Result |
|-------|--------|
| Original + cutout share transform | Pass |
| Crop affects both | Pass (compose crop source rect; preview clip-path) |
| Reset restores defaults | Pass |
| Responsive canvas | Pass (`max-h`, `min-h` mobile/desktop) |

---

## Phase 3 — Typography presets

| # | Preset | Layers | Meaningful diffs |
|---|--------|--------|------------------|
| 1 | Bold Creator | 2 | Oswald, size, ember front layer, rotation |
| 2 | Sports Energy | 2 | Bebas + number, stroke, rotation, left offset |
| 3 | Cinematic | 2 | Cinzel tracking, deep shadow, front credit |
| 4 | Luxury Editorial | 2 | Cormorant + gold VOL front |
| 5 | Fashion | 2 | Playfair + rotated issue mark |
| 6 | Neon | 2 | Orbitron glow + magenta front |
| 7 | Retro | 2 | Alfa Slab outline + year front |
| 8 | Minimal | 1 | Light Inter, wide tracking, no shadow |

All layers remain editable via `TextCustomizer`. Gradient / 3D extrusion **not** shipped (deferred to avoid core risk).

---

## Phase 4 — Export

Shared path: `exportTextBehind` → `composeScene` (full photo / cropped viewport) → cover-fit into target size. Not a DOM screenshot.

| Size | Expected |
|------|----------|
| 1080 × 1080 | Cover-fit |
| 1080 × 1350 | Cover-fit |
| 1080 × 1920 | Cover-fit |
| 1920 × 1080 | Cover-fit |
| Original | Native composed resolution |

| Format | Notes |
|--------|-------|
| PNG | Transparent where applicable |
| JPEG | White fill under opaque encode |
| WebP | Quality default 0.92 |

| Check | Result |
|-------|--------|
| Fonts awaited via `document.fonts.ready` | Pass |
| Viewport passed into export | Pass |
| Preview ≈ export composition | Pass (same compose; CSS preview is approximate for crop) |

**Manual matrix (run in browser before launch):** export each size × each format once with Bold Creator.

---

## Phase 5 — Image quality matrix

Use Unsplash-licensed (or equivalent) photographs. Existing fixture: `public/demos/portrait-source.jpg` (Michael Dam / Unsplash — see `public/demos/LICENSE.txt`).

| # | Category | Fixture | Seg. | Hair | Align | Depth | Multi-layer | Type | Export |
|---|----------|---------|------|------|-------|-------|-------------|------|--------|
| 1 | Short-haired portrait | demos + manual | Manual | Manual | Manual | Manual | Manual | Manual | Manual |
| 2 | Long-haired portrait | Manual | Manual | Manual | Manual | Manual | Manual | Manual | Manual |
| 3 | Curly-haired portrait | Manual | Manual | Manual | Manual | Manual | Manual | Manual | Manual |
| 4 | Full-body person | Manual | Manual | Manual | Manual | Manual | Manual | Manual | Manual |
| 5 | Dark background | Manual | Manual | Manual | Manual | Manual | Manual | Manual | Manual |
| 6 | Light background | Manual | Manual | Manual | Manual | Manual | Manual | Manual | Manual |
| 7 | Complex background | Manual | Manual | Manual | Manual | Manual | Manual | Manual | Manual |

**Known model limits (do not “fix” by swapping segmentation):**

- Fine flyaway hair / curls may soft-edge or clip
- Full-body with busy backgrounds is weaker than tight portraits
- Very dark clothing on dark backgrounds can confuse edges

Capture before/after via studio **Before / after** toggle + exported PNG into `docs/visual-qa/text-behind/` when running human QA.

---

## Phase 6 — Mobile

| Check | Result |
|-------|--------|
| Upload reachable in header | Pass |
| Progress (“Detecting subject…”) | Pass |
| Canvas fits viewport | Pass (improved) |
| Text controls scrollable | Pass |
| Export sticky / full-width on small screens | Pass |
| No intentional horizontal overflow | Pass (`overflow-x-hidden`) |
| Large images | On-device WASM; very large files may be slow — advise ≤4K |

Real-device pass still required on iOS Safari + Android Chrome.

---

## Phase 7 — Business integrations (audit)

| Integration | Kept | Production readiness |
|-------------|------|----------------------|
| Supabase | Yes | Env + OAuth redirect checklist |
| Google OAuth | Yes | Separate checklist below |
| Profiles | Yes | Billing columns via migration |
| Dodo Payments | Yes | Sandbox only — see `DODO_SANDBOX_TEST_CHECKLIST.md` |
| AdSense | Yes | Script + landing/pricing slots only; no third-party ad networks found beyond AdSense / Vercel Analytics |
| Stripe legacy | Present in deps | Do not use for new checkout |

### Google OAuth checklist

| # | Check | Done |
|---|-------|------|
| 1 | Google provider enabled in Supabase | ☐ |
| 2 | Authorized redirect URIs include production + local callback | ☐ |
| 3 | `/studio` reachable after login | ☐ |
| 4 | Guest → Sign in preserves ability to open editor | ☐ |
| 5 | Profile row created / loaded for new Google user | ☐ |

### Dodo sandbox / webhooks / entitlements / portal

Follow `docs/DODO_SANDBOX_TEST_CHECKLIST.md` in full. **Do not use production payment credentials.**

### Account access

| # | Check | Done |
|---|-------|------|
| 1 | Guest can edit without login | ☐ |
| 2 | Free generation limit enforced when signed in unpaid | ☐ |
| 3 | Paid profile unlocks limits | ☐ |
| 4 | Sign-out returns to guest-safe state | ☐ |

---

## Phase 8 — Legal

See `docs/LICENSING_STATUS.md` and `docs/PRODUCTION_LAUNCH_CHECKLIST.md` Go / No-Go.

- AGPL-3.0 application + IMG.LY AGPL dependency: **not** proprietary-cleared
- Privacy / Terms / cookie / advertising disclosure / deletion: **verify before public ads + payments**

---

## Phase 9 — Engineering QA

Run locally:

```bash
npm run lint
npx tsc --noEmit
npm run build
```

| Gate | Result |
|------|--------|
| Lint | Pass (`npm run lint`, exit 0; one pre-existing hooks warning in `hover-border-gradient.tsx`) |
| Typecheck | Pass (`npx tsc --noEmit`) |
| Unit tests | None configured in `package.json` |
| Production build | Pass (`npm run build`) |
| Browser / mobile | Manual |

### Screenshot package (manual)

- Homepage hero + styles grid
- Studio with subject + preset
- Export samples (square + story)
- Mobile studio
- Before / after pair

Store under `docs/visual-qa/text-behind/` when captured.

---

## Acceptance vs brief

| # | Criterion | Verdict |
|---|-----------|---------|
| 1 | Core Text Behind reliable | Conditionally pass — engine intact; 7-image human matrix open |
| 2 | Eight professional styles | Pass |
| 3 | Crop + positioning | Pass |
| 4 | High-resolution export | Pass (code); manual size×format open |
| 5 | Mobile usable | Conditionally pass |
| 6 | No core engine regression | Pass (segmentation untouched) |
| 7 | Payment ready for sandbox testing | Conditionally pass — run Dodo checklist |
| 8 | Licensing accurately documented | Pass |
| 9 | Homepage one clear product | Pass |
| 10 | No unfinished secondary features exposed | Pass |

**Overall:** Feature-complete for Text Behind MVP polish. **Not** declared public-launch-ready until legal Go / No-Go and human visual/payment checklists close.
