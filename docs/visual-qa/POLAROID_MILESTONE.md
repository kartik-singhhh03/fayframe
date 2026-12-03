# Polaroid Milestone — status

**Checkpoint before work:** `dfbc837`  
**Audit commit:** `4e021c9`  
**Date:** 2026-11-30

## Delivered

1. Visual gap audit (`docs/visual-qa/VISUAL_GAP_AUDIT.md`)
2. Design refs organized under `docs/design-references/{target,current}/`
3. Reusable scene-graph types + Canvas renderer (`lib/editor/scene-graph/`)
4. Three Polaroid art directions:
   - **Floating** — studio colour + grain, paper frame, top/side breakout, shadows
   - **Pop-Out Portrait** — oversized tilted card, stronger scale defaults
   - **Held** — full-bleed photo world + frame portal + bottom/side breakout (no hand overlay yet)
5. User controls: subject scale/position, frame scale/angle, breakout direction, shadow, background, crop zoom, caption
6. Preview === export for Polaroid (same `composePopOut` → `renderSceneGraph`)
7. Asset licence notes (`docs/visual-qa/ASSETS.md`)

## Intentionally incomplete

| Item | Status |
|------|--------|
| Licensed hand-and-frame overlay for Held C | Documented; not shipped (no fake hands) |
| Phone Escape / Paper Break / Magazine rebuild | Deferred until Polaroid approved |
| Poster Studio art direction | Deferred — still photo + headline |
| Full visual QA matrix (7 subject types × templates) | Needs real user uploads in browser |
| JPEG / WebP export UI toggle | Pipeline supports mimeType; UI still exports PNG |

## Honest quality notes

- Floating / Portrait are a large step up from “white rectangle on black,” but still Canvas-procedural — not photographic product mockups.
- Held aligns cutout to the cover-fit world; slight frame tilt is disabled by default so portal and world stay registered.
- Group photos still produce one combined mask (segmentation unchanged).
- Contact shadows are elliptical approximations, not true silhouette shadows.

## How to review

1. Open `/studio` → Pop-Out
2. Upload a portrait with clear subject edges
3. Switch Floating / Portrait / Held
4. Adjust breakout (try Bottom + sides on full-body)
5. Export PNG and compare to on-screen preview — they must match
