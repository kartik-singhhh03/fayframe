# Fayframe Export Composition Fidelity Report

**Date:** 2026-12-05  
**Branch:** `fayframe/text-behind-mvp`  
**Evidence:** Android production — preview shows `Slayyy`; downloads show oversized letter fragments (`ay` / `aV`) with zoomed/cropped framing at 640×640 and 1080×1350.

---

## 1. Confirmed root cause

| # | Defect | Effect |
|---|---|---|
| A | **Dual renderers** — CSS overlay preview vs canvas `composeScene` export | Preview and download could never stay pixel-consistent |
| B | **Typography:** export used `fontSize * 3` absolute px; preview used `clamp(..., fontSize×0.12vw, fontSize px)` on a **forced 1:1** stage | On small composition stages (~640) text filled the frame; only middle glyphs of `Slayyy` remained visible → looked like different text (`ay`/`2V`) |
| C | **Export resize used COVER (`Math.max`)** | Instagram Portrait / Square silently zoomed and cropped the composition |
| D | **Decoded preview reuse** could treat layout CSS size as intrinsic when `naturalWidth` was unavailable | Composition stage collapsed toward ~preview box size, amplifying B |

**Not** primarily a stale IndexedDB text string: the downloaded glyphs are consistent with a catastrophically scaled rendering of the same word.

---

## 2. Why previous fixes were insufficient

| Commit | What it fixed | What it left broken |
|---|---|---|
| `a697a7f` | Blob registry / createImageBitmap | Still second-decoded; no shared geometry |
| `cb996e2` | Reuse preview drawable; canvas→canvas scale | Still CSS≠canvas typography; still COVER crop; drawable size could fall back to CSS width |

Downloading a file ≠ matching the editor.

---

## 3. Preview vs export (before → after)

| Concern | Before | After |
|---|---|---|
| Renderer | CSS DOM overlay + separate canvas export | **`renderComposition(snapshot, canvas)`** for both |
| Stage aspect | Forced square `1 / 1` | Matches cropped source aspect |
| Font size | `fontSize*3` vs vw clamp | `fontSize / 1080 * stageWidth` |
| Output fit | COVER | **CONTAIN (FIT)** by default |
| State | Live React props (risk of drift) | Immutable **snapshot** at Download click + text fingerprint check |
| Image size | `naturalWidth \|\| width` | **Intrinsic `naturalWidth` only** |

---

## 4. Image geometry corrections

Central module: `lib/editor/composition-geometry.ts`

- `DESIGN_WIDTH = 1080` authoring space  
- `croppedSourceSize` / `compositionStageSize`  
- `textFontSizePx` / letter-spacing / stroke / shadow scaling  
- `fitSourceToDest(mode: contain|cover)`  
- `resolveExportDimensions` (exact preset / original / custom; errors above 8192)

---

## 5. Stale state corrections

- `captureCompositionSnapshot()` clones text layers + viewport at export start  
- Export modal verifies `textFingerprint` before download  
- Regression token: `FAYFRAME-EXPORT-CHECK-927` covered in geometry unit test  

---

## 6. Typography corrections

- Removed `fontSize * 3`  
- Shared stage-relative sizing for fill, stroke, glow, shadow, extrusion, padding  
- `document.fonts.ready` awaited in compose  

---

## 7. Text Behind Image tests

| Suite | Result |
|---|---|
| `npx tsc --noEmit` | PASS |
| `npm run lint` | PASS |
| `npm test` (incl. `test-export-image-load`, `test-composition-geometry`) | PASS |
| `npm run build` | PASS |
| Geometry: square/portrait/landscape contain/cover, original dims, font scaling | PASS |
| Playwright `studio-mobile-preview` | Run in release gate (canvas preview) |

---

## 8. Remove Background tests

- Cutout export already **contain-fits** and preserves PNG alpha (no checkerboard bake)  
- Preview registration of decoded cutouts retained  
- Independent device retest still required for refine→export on Android  

---

## 9. Expected file dimensions

| Selection | File pixels |
|---|---|
| Original photo size | Exact composed (cropped) source stage |
| Instagram Square | 1080×1080 (letterbox if needed) |
| Instagram Portrait | 1080×1350 (letterbox if needed) |
| Custom | Exact W×H |

Encoded blob re-checked via `createImageBitmap` when available.

---

## 10. Alpha transparency

- Text Behind PNG/WebP: clearRect letterbox (transparent) under FIT  
- JPEG/PDF: white flatten  
- Remove BG PNG/WebP: clearRect; JPEG solid background  

---

## 11. Android and desktop testing

| Environment | Status |
|---|---|
| Desktop Chromium / build | Automated PASS |
| Playwright mobile viewports 320–412 | Preview height + canvas visibility |
| **Real Android Chrome + owner photo** | **Not available in-agent — must retest after deploy** |

---

## 12. Remaining limitations

1. Live preview paints at `maxEdge ≤ 1280` then CSS-scales; export uses full stage (same ratios). Minor antialias differences only.  
2. FIT letterboxing adds transparent/white bars when preset aspect ≠ photo aspect — intentional; COVER is no longer silent default.  
3. Canvas preview is slightly heavier than CSS overlay on low-end phones (debounced 48ms).  
4. Physical Android verification of the failing museum photo is an owner step after Vercel promotes this commit.  

---

## Files modified

- `lib/editor/composition-geometry.ts` (new)  
- `lib/editor/compose.ts`  
- `lib/editor/export.ts`  
- `lib/editor/image-source.ts`  
- `components/studio/canvas-preview.tsx`  
- `components/studio/export-modal.tsx`  
- `scripts/test-export-image-load.mjs`  
- `scripts/test-composition-geometry.mjs` (new)  
- `e2e/studio-mobile-preview.spec.ts`  
- `package.json`  
- `docs/launch-qa/FAYFRAME_EXPORT_COMPOSITION_FIDELITY_REPORT.md`  
