# Fayframe — Text Behind Flagship Product Plan

**Branch:** `fayframe/transform`  
**Date:** 2026-11-30  
**Constraint:** Preserve segmentation, Text Behind compose order, Supabase, OAuth, Dodo, AdSense. No model change.

---

## 1. UI/UX audit (current)

| Surface | Current state | Gap vs flagship Text Behind |
|---------|---------------|------------------------------|
| Homepage hero | “Break the frame” + Pop-Out primary | Wrong identity; three equal studios |
| Homepage body | Pop-Out presets + Poster templates dominate | Text Behind buried as one card |
| `/studio` default | Already `mode: "text-behind"` | Mode tabs still equal weight (Text / Pop-Out / Poster) |
| Editor layout | 50/50 canvas + accordion panel | Not typography-first; no style gallery |
| Text engine | Multi layers, font, color, position, size, weight, opacity, rotate, tilt, letterSpacing | Missing: line height, align, outline, glow, depth (front/behind), hide/lock, wrapping |
| Export | `composeScene` = bg → text → cutout | Solid; must stay the source of truth |
| Monetization | Letter spacing + tilt gated; 2 free gens | Keep free basic Text Behind attractive |
| Ads | Landing slot exists | Keep off canvas/export |

**Working strengths to keep:** on-device IMG.LY cutout, shared SceneProvider (mode switch without re-seg), undo/redo, Dodo/Supabase wiring.

---

## 2. Target product story

**Primary:** “Make your photos stand out. Literally.”  
**Support:** Upload → AI subject → text behind → customize → download.

Not a Canva clone. Not Pop-Out/Poster first.

---

## 3. Implementation phases (this pass)

| Phase | Scope | Status |
|-------|--------|--------|
| A | Audit + plan (this doc) | Done |
| B | Homepage reposition + Text Behind sections | Done (this PR wave) |
| C | Studio: Text Behind primary chrome; secondary tools demoted | Done |
| D | Style presets library (editable layers) + panel UX | Done (8 presets) |
| E | Typography field extensions (outline, lineHeight, align, depth, visible/lock) | Done (core) |
| F | Full advanced effects / mobile bottom sheet / zoom-pan / gradients / extrusion | Later |
| G | Visual QA exports of editor compositions | Next — use `/demos` licensed assets |

Pop-Out / Poster: remain accessible, no deep investment this phase.

---

## 4. Homepage IA

1. Hero transformation (before/after Text Behind)  
2. How it works (4 steps)  
3. Typography styles (preset thumbnails)  
4. Use cases (sports / fashion / portrait / music / creator / social)  
5. Editor features  
6. Free vs Pro  
7. FAQ  
8. Secondary tools (quiet link row)  
9. AdSense (content area only)

---

## 5. Studio chrome

- Default mode: Text Behind  
- Primary label: “Text Behind”  
- Secondary: “More tools ▾” → Pop-Out, Poster  
- Desktop: styles + layers left; canvas center; properties right (progressive)  
- First paint: empty state pushes Upload + “Text goes behind your subject”

---

## 6. Presets

Eight categories → apply `TextSet[]` configs (never flattened images).  
Thumbnails: CSS/SVG mock cards + licensed demo photo where used.

---

## 7. Licence / AGPL

Demo assets: Unsplash fixture already documented, or CSS-only comps.  
Do not claim proprietary clearance for IMG.LY AGPL stack.
