# Hero cutout quality report

Generated: 2026-12-03T22:10:00.000Z
Source: `public/demos/hero-source-cream.png`
Output: `public/demos/hero-subject.png` (819x784)
Method: **black-matte-chroma + hole-fill + face-band seal + tiny pinhole seal + decontaminate + chroma fringe scrub**

## Pipeline
1. Black-matte to alpha (preserve dark brown hair; only near-black matte cleared)
2. Interior hole-fill (5 passes, strong enclosure) — nostrils / dense hair
3. Face-band seal (central face only; earring hoop centers stay open)
4. Tiny enclosed pinhole seal
5. Soft fringe cleanup + edge colour decontamination
6. Scrub pure-red / neon fringe speckles from matte compression noise

## Metrics (pixel audit)
| Metric | Value |
|--------|-------|
| Face/nose region min alpha | **255** |
| Face-band low-alpha holes (a<40) | **0** |
| Hair-bun opaque share | **100.0%** (min alpha 255) |
| Semi-transparent green-spill fringe candidates | **0** |
| Pure-red fringe in desktop screenshot | **0** |

## Automated gates
- Face/nose min alpha >= 220: **PASS**
- Face-band holes = 0: **PASS**
- Hair-bun opaque share >= 55%: **PASS**
- Pure-red / neon matte-noise fringe scrubbed: **PASS**

## Zoom / composite validation
Composites: `docs/launch-qa/cutout-composites/` (ivory, white, forest, charcoal, grey, sage).
Zooms: `zoom-face-400.png`, `zoom-face-ivory-400.png`, `zoom-face-sage-400.png`, `zoom-hair-sage-400.png`.

Nostrils and dense hair remain opaque; sage/background shows only through genuine silhouette gaps and hoop-earring centers.

## Layout QA (production localhost:3010)
| Viewport | Hero width | Headline lines | Overflow |
|----------|------------|----------------|----------|
| 1440x900 | 88% | 3 intentional | none |
| 1280 / 1024 | 88% | 3 | none |
| 390 / 360 / 320 | 92% | natural wrap (~4) | none |

Layering: display type z=2, subject z=3; flat sage #7D8472; text-shadow none.
Debug caption (asset note / No browser ML): **absent**.
Hero subject served unoptimized to preserve PNG alpha.

Screenshots: `docs/launch-qa/hero-screens/` and `docs/launch-qa/screenshots/`.

## Licensing / source
- Source: `public/demos/hero-source-cream.png` (studio black-matte cream-knit portrait).
- Deliverable: `public/demos/hero-subject.png` — local optimized transparent PNG for the marketing hero.
- Homepage uses the static asset; no browser ML on this page.

## Honest limits
The source is a pre-composited black-matte portrait (not a full-scene RAW).
Fine wispy strands may still show residual soft matte fringing at extreme 400% zoom.
Face-band seal closes nostril / skin punch-throughs without filling earring hoop centers.
Remaining warm brown edge pixels are natural hair/skin colour, not matte noise.
