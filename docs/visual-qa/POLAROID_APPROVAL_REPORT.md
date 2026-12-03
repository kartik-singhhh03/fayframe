# Fayframe Polaroid Pop — Visual Approval Report

**Branch:** `fayframe/transform`  
**Named checkpoint:** `4e021c9`  
**Code under review:** Uncommitted scene-graph Polaroid work on top of `4e021c9`  
**Date:** 2026-11-30  
**Engine modified during QA?** No  

---

## Summary

We generated real studio previews and PNG exports for all three Polaroid scenes using one licensed Unsplash portrait. Production TypeScript and build remain green, but **visual quality does not meet the commercial gate**.

| Decision | Result |
|----------|--------|
| **Quality gate** | **FAIL** |
| **Recommendation** | **2. REFINE POLAROID BEFORE PROCEEDING** |

Floating and Portrait still read primarily as a tilted Polaroid card on a coloured stage. Breakout is weak or absent on a head-and-shoulders crop. Held is broken on this photo (frame collapses into a white bar across the face). Preview vs export share layout but are **not pixel-identical** on grainy studio scenes because grain uses `Math.random()` each render.

---

## Test photograph

| | |
|--|--|
| File | `docs/visual-qa/fixtures/unsplash-michael-dam-portrait.jpg` |
| Author | Michael Dam |
| Licence | Unsplash License — `docs/visual-qa/fixtures/SOURCE_LICENSE.txt` |
| Why chosen | Clear single subject, head/shoulders, good lighting, separable background |
| Used for A/B/C | Yes (identical source + cutout) |

**Not used:** design-reference screenshots (copyright), synthetic blob fixture (not a real portrait).

**Missing fixtures (not tested):** full-body, arms-spread, seated, pet, product — none present under a verified licence.

---

## Implementation inspection (verified)

| Path | Role confirmed |
|------|----------------|
| `lib/editor/scene-graph/` | Layer types + `renderSceneGraph` Canvas pipeline |
| `lib/editor/scenes/polaroid.ts` | A/B/C scene builders |
| `lib/editor/popout-compose.ts` | Polaroid → scene graph; phone/paper/magazine legacy |
| `components/studio/popout-preview.tsx` | Calls `composePopOut` (same as export) |
| `components/studio/mode-panels.tsx` | Variant cards + controls |
| Cutout | IMG.LY `removeBackground` via `SceneProvider` (unchanged) |

Preview and Export both call `composePopOut` → `buildPolaroidScene` → `renderSceneGraph`. That wiring is real. Visual quality of the *result* is the failure mode.

---

## Artifact paths

Directory: `docs/visual-qa/review-4e021c9/`

| Artifact | Path |
|----------|------|
| Floating preview | `floating-preview.png` (1600×2400) |
| Floating export | `floating-export.png` (1600×2400) |
| Portrait preview | `portrait-preview.png` (1600×2400) |
| Portrait export | `portrait-export.png` (1600×2400) |
| Held preview | `held-preview.png` (1600×2400) |
| Held export | `held-export.png` (1600×2400) |
| Comparison sheet | `comparison-sheet.png` |
| Live UI captures | `floating-ui.png`, `portrait-ui.png`, `held-ui.png` |
| Capture metadata | `capture-meta.json` |
| Settings log | `SETTINGS.md` |

Capture method: Playwright against `http://localhost:3000/studio` — upload → segment → variant → read preview data-URL → click **Export** download. Not mockups.

---

## Scene evaluations

### A — Floating Polaroid

**What works**
- Studio Blush background + paper-coloured frame + footer caption.
- Soft elliptical ground shadow under the card.
- Original photo clipped to the window; cutout aligned to the same contain-fit.
- Live UI shows at most a slight hair overlap on the top border.

**Defects**
- **Breakout is commercially unconvincing** for this headshot: with defaults (scale 1.10, Y −0.06, top+sides), the subject largely remains *inside* the window. Arms/shoulders do not cross the frame as in target refs.
- Frame is a flat rounded rect + gradient wash — not paper thickness, fiber tear, or true perspective.
- Wall “subject shadow” is a soft ellipse, not a silhouette-matched cast.
- No contact shadow of hair/hands onto the white border.
- Grain noise re-rolls every render (see preview/export).

**Verdict:** Improved over “white box on black,” still closer to a decorative frame than a share-worthy pop-out.

### B — Pop-Out Portrait

**What works**
- Larger card, stronger tilt (−12°), Studio Sun yellow stage — clearer visual identity than Floating.
- Slightly more chance of top-edge hair spill due to higher subject scale (1.14).

**Defects**
- Breakout still subtle; not a decisive “person escaping the frame.”
- Hair edges against the studio colour look cut-out; soft halo / smudge risk at the crown.
- Same flat-card and ellipse-shadow limitations as Floating.
- No side-arm breakout on this portrait pose (pose limitation + scale).

**Verdict:** Best of the three aesthetically, still below target reference richness.

### C — Held / Portal

**What works**
- Preview and export byte-identical (no studio grain layer).
- Correctly omits fake hand art.

**Defects (blocking)**
- On a tight head-and-shoulders photo, the portal frame sits across the face: **thick white bar over the forehead**, caption stranded on the torso — reads as a broken overlay, not a Polaroid portal.
- Bottom+sides breakout cannot express legs/arms that are not in frame.
- Full-bleed cover world + border ring needs a wider/full-body source; defaults do not protect against this failure mode (no auto reframing / tip gate beyond copy).

**Verdict:** Fail for this asset. Not a “held Polaroid” product beat.

---

## Scores (0–10)

| Criterion | Floating | Portrait | Held |
|-----------|---------:|---------:|-----:|
| 1. Subject segmentation quality | 7 | 7 | 7 |
| 2. Hair / fine-edge preservation | 5 | 4 | 5 |
| 3. Original / cutout alignment | 8 | 8 | 6 |
| 4. Breakout realism | 3 | 4 | 1 |
| 5. Frame quality | 5 | 5 | 2 |
| 6. Perspective | 3 | 4 | 2 |
| 7. Contact shadows | 4 | 4 | 2 |
| 8. Background quality | 6 | 6 | 3 |
| 9. Composition | 5 | 6 | 2 |
| 10. Preview / export consistency | 6* | 6* | 10 |
| **Average** | **5.2** | **5.4** | **4.0** |

\*Structure matches; sampled pixel diff ≈ **35%** (Floating) and **21%** (Portrait) due to non-deterministic grain (`Math.random` in `paintGrain`). Held **0%** diff / byte-identical.

---

## Preview vs export verification

| Scene | Dimensions match | Byte-identical | Structural match | Notes |
|-------|------------------|----------------|------------------|-------|
| Floating | Yes 1600×2400 | No | Yes | Grain re-seed |
| Portrait | Yes | No | Yes | Grain re-seed |
| Held | Yes | Yes | Yes | No grain layer |

**Conclusion:** Shared pipeline claim is true for *layout*. Commercial “preview === export” promise fails for studio variants until grain is deterministic (seeded) or disabled for export parity. **Not fixed in this QA pass** (engine freeze).

---

## Distance to target references

Target folder: `docs/design-references/target/`

| Target trait | Current gap |
|--------------|-------------|
| Multi-edge body breakout (arms, legs) | Rarely achieved; headshot defaults keep subject inside |
| Subject interacting with frame (gripping, stepping out) | Absent |
| Material paper depth / curled flaps | Flat card only |
| Continuous world portal (held) | Broken on close crops |
| Editorial finishing | Captions OK; lighting/grade weak |
| Share-worthiness | Not yet |

---

## Technical checks (non-visual)

| Check | Result |
|-------|--------|
| `tsc --noEmit` | Pass |
| Production build (prior) | Pass |
| Segmentation config changed | No |
| Text Behind / Supabase / OAuth / Dodo / AdSense | Untouched |
| Paid AI APIs | None |

Technical green ≠ visual pass.

---

## Identified defects (priority)

1. **P0 — Held scene failure on headshots** — frame/caption overlay face; needs crop guidance, different default geometry, or block variant until suitable pose.
2. **P0 — Breakout too weak under defaults** — users will not see a clear pop-out without heavy manual slider work; defaults must force visible overlap for typical portraits.
3. **P1 — Non-deterministic grain** — preview/export pixel mismatch on Floating/Portrait.
4. **P1 — Shadows are generic ellipses** — not subject-shaped contact shadows on the frame.
5. **P2 — Frame is still a flat rectangle** — lacks paper thickness, inner lip AO, subtle perspective warp.
6. **P2 — No licensed fixtures** for full-body / arms / seated / pet / product — cannot close the broader QA matrix.

---

## Recommended improvements (for next refine pass — not done here)

1. Raise default `subjectScale` / negative Y (or auto “lift to breakout”) so hair/shoulders clearly overlap the top border on headshots.
2. Seed grain (or bake once per compose) so preview === export bytes.
3. Held: detect subject bbox vs card; if window covers face center, auto-shrink/move card or show a blocking tip; prefer bottom breakout only when legs exist.
4. Add true contact shadow along breakout edge (gradient along top border under cutout).
5. Add 1–2 licensed full-body Unsplash fixtures before re-running the gate.
6. Only then consider Paper Break.

---

## Known limitations (honest)

- Segmentation remains a single combined mask (groups unsupported).
- Held has no hand asset by design.
- One portrait cannot validate bottom-leg breakout.
- This report judges the **uncommitted** Polaroid scene-graph sitting on `4e021c9`, not the audit-only tree of that commit alone.

---

## Approval rule application

| Rule | Met? |
|------|------|
| Professionally presentable compositions | Partial (A/B decorative; C broken) |
| Subject visibly breaks the frame | **No** (weak/absent commercially) |
| Preview and export match | **No** for A/B (grain); yes for C |
| No major visual defects | **No** (Held P0; weak breakout) |

→ **FAIL**

---

## Final recommendation

### 2. REFINE POLAROID BEFORE PROCEEDING

Do **not** start Paper Break until:

1. Defaults produce an unmistakable breakout on this same portrait.  
2. Held either works for headshots or hard-fails with clear UX.  
3. Preview/export are visually and (ideally) bitwise stable.  
4. At least one licensed full-body fixture is added and re-captured.

Upload for next round if you can: a **full-body or three-quarter** photo (subject standing, arms visible, plain-ish background, ≥1600px), Unsplash-licensed or your own shoot — place it under `docs/visual-qa/fixtures/` with a licence note.
