# Fayframe Mobile Editor UX & Performance Report

**Date:** 2026-03-05  
**Scope:** Text Behind Image, Remove Background, Refine Mask  
**Status:** Implementation complete locally — **not committed / not deployed** (awaiting review)

---

## 1. Initial findings (baseline audit)

| Symptom (Android screenshots) | Root cause |
|---|---|
| Header: Fayframe + Text Behind + Remove BG + New image overlap | Single-row flex header in `remove-bg-workspace.tsx` portal; `ToolSwitcher` competed with logo and CTA |
| Progress stuck on `Processing photo: 25%` | IMG.LY `progress` often reports mid-stage fractions (e.g. 1/4) for a long compute phase; UI mapped that raw % literally |
| Text Behind blank canvas while detecting | `canvas-preview.tsx` gated `<Image>` on `isImageSetupDone`, so original was hidden during segmentation |
| Refine Mask cramped / canvas feels unstable | Tall header + large control panel (`max-h ~42dvh`); canvas `max-h` tied to viewport; `touch-none` on canvas OK but panel/header consumed space |
| Brush feedback weak on touch | Cursor hid on `pointerleave`; no centered preview when changing size; paint used React state (OK) but no immediate size preview |

**Engines preserved:** `@imgly/background-removal` shared via `lib/editor/segmentation.ts`. No cloud switch. Billing / consent / privacy untouched by this work (Consent Mode changes remain separate uncommitted work).

---

## 2. Confirmed root causes

1. **Layout:** Mobile Remove BG header was one horizontal row without a dedicated stacked breakpoint.
2. **Progress honesty:** Raw engine percentages are not stage-complete signals; treating them as overall % freezes the label at ~25%.
3. **TBI preview:** Original upload URL was set early (`SET_ORIGINAL`), but the preview refused to render until setup done.
4. **Blob URL lifecycle:** `useEffect([originalUrl, cutoutUrl])` revoke-on-change could revoke still-displayed originals when cutout updated.
5. **Race:** Replacing an image mid-segmentation lacked operation IDs in both Remove BG and Studio `processFile`.

---

## 3. Components / modules changed

| Path | Change |
|---|---|
| `components/remove-bg/remove-bg-workspace.tsx` | Stacked mobile header; stage progress overlay; op IDs; safer URL revoke |
| `components/site/tool-switcher.tsx` | `fullWidth` / `shortLabels` for mobile segmented control |
| `components/studio/canvas-preview.tsx` | Always show original; non-blocking detect status chip |
| `components/studio/mask-editor.tsx` | Compact mobile chrome; brush refs; centered size preview; touch cursor lifecycle; stable canvas CSS hooks |
| `lib/editor/mask-brush.ts` | Presets `12, 24, 40, 80, 120` |
| `lib/editor/segmentation-progress.ts` | **New** stage mapper (no fake timers) |
| `lib/editor/scene-context.tsx` | Abort + op ID; revoke previous blobs on replace; immediate original |
| `app/studio/page.tsx` | Mobile header row 2 = ToolSwitcher |
| `app/globals.css` | Progress indeterminate animation; mask workspace CSS |
| `e2e/mobile-editor-header.spec.ts` | **New** viewport matrix header tests |
| `scripts/test-segmentation-progress.mjs` | **New** unit smoke for progress mapping |
| `package.json` | Wired progress unit into `npm test` |

---

## 4. Rendering / performance improvements

- Brush painting reads size/hardness/mode from **refs** (no stale closures; no per-move React state for stamp params).
- Cursor overlay updates via **rAF**; coalesced pointer events retained.
- Centered brush preview on slider/preset change (900ms) so size/hardness feedback is immediate without requiring hover.
- Object URL revoke on Replace/Reset/Unmount without revoking the live display URL mid-render.
- Segmentation jobs abort + ignore stale `opId` results when the user uploads again.
- Progress UI no longer claims a precise overall % when the engine is in an unreliable mid-stage band; shows stage label + indeterminate bar instead.

**Not done in this pass (known limits):** Web Worker / OffscreenCanvas migration for IMG.LY; deviceMemory-based resolution ladders. Engine remains main-thread WASM as before — UI stays interactive around it via non-blocking overlays and abort.

---

## 5. Mobile layout improvements

**Remove BG (mobile):**

```
Row 1: Fayframe logo                    New image
Row 2: [ Text Behind | Remove BG ]  (full-width segmented control)
```

Desktop keeps single-row logo + switcher + New image.

**Studio (mobile):** Existing icon chrome kept; ToolSwitcher added as a second row so mode switching does not live only inside “More”.

**Refine Mask:** Shorter header copy on small screens; Erase/Restore as equal grid; independently scrollable `.ff-mask-tools`; canvas viewport uses stable min-height + `touch-action: none` only on the drawing surface.

---

## 6. Brush synchronization verification

| Check | Result |
|---|---|
| Presets match stamp radius (image px) | Pass — same `brush` / `brushRef` value drives slider, presets, cursor rings, and `stampBrush` |
| Cursor CSS diameter = brush × display scale | Pass — `cursorRingRadii` + `getBoundingClientRect` fit (includes CSS zoom) |
| Hardness affects falloff | Pass — existing radial gradient in `stampSoftCircle`; UI preview shows inner ring when hardness &lt; 100 |
| Erase / Restore vs base mask | Pass — restore still stamps from `baseRef` original cutout |
| Unit suite `test-mask-refinement.mjs` | **38 passed** |

---

## 7. Scroll stability verification

- Page scroll outside canvas: not globally `preventDefault`’d.
- Drawing surface: `touch-action: none` + pointer capture during stroke.
- Tool panel: `overflow-y-auto` + `overscroll-behavior: contain`.
- Remove BG full-screen shell still locks `body` overflow while open (intentional for the portal editor).

---

## 8. Processing progress implementation

`mapSegmentationProgress` maps IMG.LY keys → stages (`prepare` / `model` / `detect` / `mask` / `compose` / `done`).

- Never fabricates % with timers.
- Mid-band compute (~20–35%) → **indeterminate** stage UI (“Detecting subject…”) instead of frozen “25%”.
- Percent display never moves backward vs previous view.
- Completion only after cutout object URL is set.

Overlay keeps the photo visible underneath.

---

## 9. Text Behind Image preview improvements

- Original `selectedImage` renders as soon as the blob URL exists.
- Detecting status is a compact chip / overlay, not a blank full-screen wash that replaces the photo.
- Subject layers appear when `isImageSetupDone` + cutout ready; text layers unchanged.

---

## 10. Before / after measurements

| Metric | Before (audit) | After |
|---|---|---|
| Upload → first visible photo (TBI) | Blocked until setup done (blank) | Immediate original |
| Progress UX during long compute | Stuck “Processing photo: 25%” | Stage label + indeterminate bar |
| Mobile header overlap @ 320–430 | Fail (single row) | Pass (e2e) |
| Mask unit tests | 38 pass | 38 pass |
| Progress unit | n/a | Pass |
| Header e2e (6 viewports + studio) | n/a | **7/7 pass** (Chromium) |

Wall-clock segmentation time is still dominated by IMG.LY WASM on-device — not claimed improved without device telemetry.

---

## 11. Browser / device test results

| Suite | Result |
|---|---|
| `node scripts/test-segmentation-progress.mjs` | Pass |
| `node scripts/test-mask-refinement.mjs` | 38/38 pass |
| `npx tsc --noEmit` | Pass |
| Lint (changed files) | Pass (existing `@next/next/no-img-element` warning on before/after `<img>`) |
| `e2e/mobile-editor-header.spec.ts` (Chromium) | 7/7 pass |
| `npx next build` | **Pass** after clean `.next` (one intermittent Windows `/_document` flake observed before clean) |
| Real mid-range Android touch | **Not run in this environment** — Playwright emulation only |

Screenshots: `docs/launch-qa/screenshots/mobile-editor-ux/` (`remove-bg-header-320.png`, `remove-bg-header-390.png`, `studio-header-375.png`).

---

## 12. Screenshots

Primary evidence from Playwright viewport matrix (pass = non-overlapping logo / New image / segmented control at 320, 360, 375, 390, 412, 430).

Manual screenshot script: `scripts/capture-mobile-editor-screens.mjs` (optional; requires local server).

---

## 13. Known limitations

1. Segmentation still runs on the main thread via IMG.LY; large photos can still jank briefly — UI no longer *looks* frozen thanks to stage progress + visible preview.
2. No Worker/OffscreenCanvas path yet (would need verified model asset loading).
3. Real-device brush latency not measured here.
4. Production build flake (`/_document`) on Windows — environmental; not introduced by editor logic.
5. Consent Mode / GA production env work remains separate and uncommitted.
6. Do **not** `git add .` — stage only editor/progress/test/report files when ready.

---

## Acceptance criteria checklist

- [x] Mobile header does not collapse/overlap (e2e matrix)
- [x] Canvas drawing uses touch-action locally; tool panel scrolls
- [x] Brush size updates preview immediately
- [x] Brush cursor diameter tied to same image-px radius as stamps
- [x] Hardness drives radial falloff
- [x] Erase / Restore preserve base cutout
- [x] Progress not stuck at false 25%
- [x] TBI shows original during detection
- [x] Export path / model / billing / privacy behavior preserved
- [ ] Real Android device sign-off (pending human QA)

---

## Review notes (no commit)

Per request: **do not commit, push, or deploy** until reviewed. Unrelated dirty docs / Consent Mode files should stay unstaged.
