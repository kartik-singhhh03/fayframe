# Fayframe Visual Gap Audit — Professional Quality Phase

**Branch:** `fayframe/transform`  
**Checkpoint HEAD before changes:** `dfbc837`  
**Date:** 2026-11-30  
**Scope:** Audit only for Text Behind / Pop-Out / Poster. No Text Behind segmentation changes. Billing/auth untouched.

**Reference locations:**
- Target: `docs/design-references/target/`
- Current: `docs/design-references/current/`

---

## Verified source paths

| Area | Path | Role |
|------|------|------|
| Pop-out templates | `lib/editor/popout-templates.ts` | Card ratios, insets, colours, stage |
| Pop-out canvas export | `lib/editor/popout-compose.ts` | Canvas compose (export) |
| Pop-out CSS preview | `components/studio/popout-preview.tsx` | **Separate** CSS pipeline |
| Poster compose | `lib/editor/poster-compose.ts` | Flat photo + accent + headline |
| Poster templates | `constants/templates.ts` | Colour/headline swaps |
| Text Behind compose | `lib/editor/compose.ts` | Original / text / cutout |
| Shared state | `lib/editor/scene-context.tsx` | Mode + cutout sharing |
| Studio shell | `app/studio/page.tsx` | Mode switch + export routing |
| Preview router | `components/studio/canvas-preview.tsx` | Mode-specific preview |

**Critical defect:** Preview (CSS) and export (Canvas) are duplicated. They can diverge. Professional phase requires one scene-graph renderer for both.

---

## PART 1 — Per-template audit

### 1. Polaroid Pop (`polaroid`)

| Criterion | Current | Target refs |
|-----------|---------|-------------|
| What renders | Dark gradient stage + flat off-white rounded rect + photo in window + cutout above top border only | Physical Polaroid on designed scene; subject breaks top/side/bottom; contact shadows on frame; textured paper; editorial depth |
| Image layers | Stage fill, frame fill, original (clipped), cutout (top breakout) | canvasBackground / sceneBackground / frameBack / photoWindow / frameFront / foregroundSubject / subjectShadow / texture / lighting |
| Subject crosses frame? | **Partially** — top edge only | Yes — top, sides, and/or bottom depending on pose |
| Clipping | evenodd punch of L/R/bottom borders | Edge-aware breakout mask + optional multi-edge |
| Shadows | Soft card drop + weak top-edge gradient | Directional frame shadow + subject→frame contact + ground contact |
| Background | Flat dark gradient | Studio colour+texture **or** continuous full-bleed photo behind frame |
| Typography | None | Optional caption / label on Polaroid footer |
| Why basic | Looks like a rotated white rectangle on black; no paper grain; no perspective; no scene | — |
| Changes needed | Scene graph; 3 Polaroid art directions (Floating / Portrait / Held); multi-edge breakout; user controls; single canvas pipeline |

### 2. Phone Escape (`phone`)

| Criterion | Current | Target |
|-----------|---------|--------|
| What renders | Same polaroid pipeline with darker “bezel” rect | Generic smartphone mockup, screen clip, reflections, shatter/pop optional, subject over bezel |
| Layers | Same 4 layers | Device body, screen content, reflections, subject, shard overlays, environment |
| Crosses boundary? | Top-only | Legs/torso over bottom bezel |
| Shadows | Generic card shadow | Device shadow + subject on screen |
| Why basic | Black rounded rect ≠ phone | — |
| Changes | **Deferred** until Polaroid approved — original generic SVG phone, no brand logos |

### 3. Paper Break (`paper`)

| Criterion | Current | Target |
|-----------|---------|--------|
| What renders | Cream card + same top breakout | Multi-layer tear: sheet, aperture, flaps, flap shadows, subject gripping edges |
| Layers | Flat frame | tornPaper back/front, flaps, shadows, texture, subject |
| Why basic | Jagged border would still be insufficient; today it’s not even torn | — |
| Changes | **Deferred** — SVG turbulence/displacement, multiple tear shapes |

### 4. Magazine Pop (`magazine`)

| Criterion | Current | Target |
|-----------|---------|--------|
| What renders | White card + top breakout (no masthead art) | Masthead behind subject, cover lines, grid, issue meta, accent rules |
| Typography | None in pop-out path | Behind + front type layers |
| Why basic | Card only | — |
| Changes | **Deferred** — original art directions (Fashion / Culture / Sports / Minimal) |

### 5. Poster templates (Arena Fire, Birthday Glow, Fashion Noir, Social Square, YouTube Thumb)

| Criterion | Current | Target |
|-----------|---------|--------|
| What renders | Full-bleed photo + accent bar + one headline colour | Art-directed scene: bg treatment, behind/front type, cutout, accents, textures |
| Layers | Photo, optional gradient wash, text, cutout | Full scene graph per category |
| Subject over text? | Cutout on top of photo; text often bottom — weak hierarchy | True typography-behind + accents |
| Why basic | Template ≈ colour + string swap on same layout | — |
| Changes | **Deferred** after Polaroid — rebuild each category with distinct composition |

### 6. Text Behind

| Criterion | Status |
|-----------|--------|
| Segmentation | Keep IMG.LY path unchanged |
| Fonts / multi-layer / tilt / export | Preserve |
| Mode switch without re-seg | Already via SceneProvider — keep |
| UI | Light polish allowed later; no engine change this milestone |

---

## Gap summary vs references

1. **No scene graph** — templates are config knobs on one shallow pipeline.  
2. **Preview ≠ export** — CSS vs Canvas.  
3. **Breakout locked to top** — references show bottom legs, side arms, multi-edge.  
4. **No designed environments** — flat gradients vs studio colour, continuous photo, or paper worlds.  
5. **Frames are rectangles** — not paper stock, not devices, not tears.  
6. **Posters are Text-Behind-lite** — not poster art direction.  
7. **Missing assets system** — no frames/textures/overlays library.  
8. **Held Polaroid** needs a licensed transparent hand+frame overlay — do not ship fake clip-art hands.

---

## Milestone order (enforced)

1. ✅ This audit  
2. Scene graph engine (shared preview/export)  
3. **Premium Polaroid A/B/C prototype** ← quality gate  
4. Paper Break → Phone Escape → Magazine Pop → Poster rebuild  
5. Visual QA matrix + honest limitations  

**Acceptance for this stage:** Polaroid Floating looks editorial (not a white box on black); preview matches PNG export; Text Behind untouched; billing untouched.
