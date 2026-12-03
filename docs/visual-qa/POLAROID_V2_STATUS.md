# Polaroid Pop Refinement V2 — status

**Branch:** `fayframe/transform`  
**Base checkpoint:** `4e021c9`  
**Date:** 2026-11-30

## Code fixes completed (Phases 1–5)

### Phase 1 — Deterministic grain
- Removed all `Math.random()` from `lib/editor/`.
- Seeded Mulberry32 PRNG + grain tile cache (`lib/editor/scene-graph/seeded-random.ts`, `render.ts`).
- Scene `grainSeed` from stable `hashSeed(variant+background)`.
- Repeatability script: `scripts/polaroid-repeatability.mjs`.

### Phase 2 — Breakout from subject mask
- `analyzeSubjectBounds()` on cutout alpha.
- `computeBreakoutLayout()` targets ~20% subject spill past breakout edges.
- Auto layout on by default; user scale/offset stack on top.
- Shared contain-fit keeps original/cutout aligned.

### Phase 3 — Floating
- Stronger defaults, blush stage + wash + deterministic grain.
- Paper lip thickness, breakout contact shadow band, headroom for spill.

### Phase 4 — Portrait
- Distinct art direction: Studio Noir, larger card, −14° tilt, heavier shadows.
- Not “Floating with different angle only.”

### Phase 5 — Held suitability
- Close headshots blocked: explanation scene + UI banner (no forehead bar).
- Caption confined to paper footer when suitable.
- No fake hand overlay.

## Phase 6 — BLOCKED

No licensed **full-body / waist-up** fixture in the repo.

Only available:
- `docs/visual-qa/fixtures/unsplash-michael-dam-portrait.jpg` (close headshot — insufficient for breakout proof / Held)
- `synthetic-portrait.png` (rejected — not a real photo)

**Per instructions: STOP here and request a photograph.**

## Tests so far
- `tsc --noEmit` — pass
- `npm run build` — pass
- Full visual QA package `review-polaroid-v2/` — **not generated** until a suitable photo is provided

## Final recommendation (interim)

**3. BLOCKED — REQUIRES BETTER INPUT PHOTOGRAPH**

After you add a licensed waist-up/full-body fixture, we will:
1. Run repeatability + preview/export captures into `docs/visual-qa/review-polaroid-v2/`
2. Score visual quality honestly
3. Issue APPROVED / NEEDS ANOTHER REFINEMENT
