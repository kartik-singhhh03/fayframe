# Capture settings — Polaroid QA review-4e021c9

## Checkpoint context

| Field | Value |
|-------|--------|
| Named review checkpoint | `4e021c9` (gap-audit commit) |
| Code under test | Uncommitted Polaroid scene-graph on branch `fayframe/transform` (working tree on top of `4e021c9`) |
| Engine modified during QA? | **No** |

## Source photograph

| Field | Value |
|-------|--------|
| Path | `docs/visual-qa/fixtures/unsplash-michael-dam-portrait.jpg` |
| Photographer | Michael Dam |
| Unsplash ID | `photo-1494790108377-be9c29b29330` |
| Licence | Unsplash License (`docs/visual-qa/fixtures/SOURCE_LICENSE.txt`) |
| Resolution used | 1600×2400 composition canvas (source natural size) |
| Subject type | Single-person head-and-shoulders portrait, clear face, red turtleneck, soft outdoor bokeh |
| Same photo for A/B/C? | **Yes** |

## Scene settings (defaults applied by variant + QA caption)

### A — Floating Polaroid

| Control | Value |
|---------|--------|
| Variant | `floating` |
| Subject scale | 1.10 |
| Subject X / Y | 0.00 / −0.06 |
| Frame scale | 0.92 |
| Frame angle | −7.0° |
| Breakout | Top + sides |
| Shadow intensity | 0.85 |
| Crop zoom | 1.00 |
| Background | Studio Blush |
| Caption | `Polaroid QA · Floating` |
| Export | PNG via studio **Export** button (`composePopOut` → `renderSceneGraph`) |

### B — Pop-Out Portrait

| Control | Value |
|---------|--------|
| Variant | `portrait` |
| Subject scale | 1.14 (variant default) |
| Subject Y | −0.08 |
| Frame scale | 1.05 |
| Frame angle | −12° |
| Breakout | Top + sides |
| Background | Studio Sun |
| Caption | `Polaroid QA · Portrait` |

### C — Held / Portal

| Control | Value |
|---------|--------|
| Variant | `held` |
| Subject scale | 1.02 |
| Subject Y | 0.04 |
| Frame scale | 0.72 |
| Frame angle | 0° |
| Breakout | Bottom + sides |
| Crop zoom | 1.05 |
| Caption | `Polaroid QA · Held` |
| Hand overlay | **Not used** (none licensed) |

## Output files

All under `docs/visual-qa/review-4e021c9/`:

| File | Role | Size (bytes) | Dimensions |
|------|------|--------------|------------|
| floating-preview.png | Preview pipeline data-URL | 6,473,122 | 1600×2400 |
| floating-export.png | Studio Export download | 6,481,490 | 1600×2400 |
| portrait-preview.png | Preview pipeline data-URL | 5,915,418 | 1600×2400 |
| portrait-export.png | Studio Export download | 5,912,255 | 1600×2400 |
| held-preview.png | Preview pipeline data-URL | 4,656,368 | 1600×2400 |
| held-export.png | Studio Export download | 4,656,368 | 1600×2400 |
| comparison-sheet.png | Side-by-side A/B/C | 2,067,225 | composite |
| *-ui.png | Live app screenshots | — | viewport |

## Additional subject fixtures

| Case | Available? |
|------|------------|
| Full-body person | **No** licensed fixture in repo |
| Arms spread | **No** |
| Seated | **No** |
| Pet | **No** |
| Product | **No** |

Only the Unsplash portrait above was used. Synthetic blob fixture was rejected for commercial QA.
