# Remove Background / mask refine QA

## Automated (ran)

Command: `node scripts/test-mask-refinement.mjs` (also wired into `npm test`).

Covered:

- Letterboxed portrait / landscape client→image mapping.
- Cursor outer radius = brush × scale at 0.5 / 0.75 / 1 / 1.5 / 2.
- Hardness 100% → inner = outer; 50% → inner half.
- Stroke interpolation fills fast-drag gaps.
- Invert / expand / contract alpha morphology.
- Finite mapping for 400², 1080², 2048², 4000×3000.
- Cursor fits 320px / 390px phone preview widths.

## Manual browser checklist

| # | Check | Status |
|---|--------|--------|
| 1 | Brush cursor visible over canvas | Manual — verify in browser |
| 2 | Cursor diameter tracks brush presets | Manual |
| 3 | Cursor tracks hardness inner ring | Manual |
| 4 | Erase removes fringe | Manual |
| 5 | Restore recovers subject from auto mask | Manual |
| 6 | Undo reverses one stroke | Manual |
| 7 | Redo restores | Manual |
| 8 | Reset to auto restores IMG.LY cutout | Manual |
| 9 | Edge smooth / feather / expand / contract | Manual |
| 10 | Remove edge halo reversible via undo | Manual |
| 11 | PNG export has transparency (checker in OS viewer) | Manual |
| 12 | WebP keeps alpha | Manual |
| 13 | JPEG uses selected solid background | Manual |
| 14 | Free user can open Refine (no Pro gate) | Code path ungated |
| 15 | Mobile: large controls, safe-area, no accidental scroll while drawing (`touch-none` on viewport) | Manual |

Do not mark pixel-perfect alignment “passed” without a browser measurement for that zoom/image pair.

## Known limitations

- Very large cutouts (4K+) make full ImageData undo history memory-heavy (capped ~25 frames).
- Soft restore uses an offscreen patch per stamp — fine for interactive use, not a GPU path.
- Magnified “above finger” loupe for mobile is not implemented; cursor still follows the contact point.
