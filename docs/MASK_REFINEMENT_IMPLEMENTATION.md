# Mask refinement implementation

Local-only mask editing for Fayframe Remove Background and Text Behind Image.

## Brush algorithm

- **Mode erase:** `destination-out` with a radial gradient stamp.
- **Mode restore:** soft-masked patch of the original automatic cutout (`destination-in` on an offscreen patch, then `source-over`).
- **Hardness (0–100):** UI control. `100` = crisp hard edge (inner radius = outer). `0` = fully feathered. Soft falloff = `(100 - hardness) / 100`.
- **Former “Softness” control** was misnamed opacity strength; it was replaced by real hardness falloff.
- Defaults: brush ≈ 3.5% of the short image edge (clamped 24–120), hardness **88%**.
- Presets: 12 / 24 / 41 / 80 / 120 px.

Stamps share one function: `stampBrush` in `lib/editor/mask-brush.ts`.

## Coordinate transform

Shared util: `lib/editor/mask-coords.ts`.

1. Read `canvas.getBoundingClientRect()` (includes CSS zoom/pan transforms on ancestors).
2. Compute object-fit **contain** letterbox via `containFit` (`lib/editor/geometry.ts`).
3. Map client → image pixels: `(local - offset) / scale`.
4. Brush radius in image pixels is the UI size; cursor CSS radius = `brush × fit.scale`.

The **same** mapping drives cursor overlay and stroke application. Stroke gaps are filled with `interpolateStrokePoints` (spacing ≈ 0.22 × brush radius). Coalesced pointer events are used when available.

## Cursor

Overlay circle in the viewport (`pointer-events: none`):

- White + dark double outline.
- Inner ring shows hard core (hidden when hardness ≈ 100%).
- Center crosshair.
- Native cursor hidden only over the editing viewport.

## Edge operations (free, local)

`lib/editor/mask-edges.ts`:

| Op | Method |
|----|--------|
| Smooth | Box-blur alpha only |
| Feather | Soft alpha dilation at fringe |
| Expand / contract | Circular morphological dilate / erode on alpha |
| Remove edge halo | Replace fringe RGB with opaque-neighbour average; keep alpha |
| Invert | Invert alpha |
| Presets | Fine Hair, Smooth Portrait, Sharp Object, Product Edge |

None of these re-run IMG.LY segmentation.

## History

- One undo entry per completed brush gesture (pointer down → up) or per edge operation.
- Redo stack cleared on new edits.
- Reset to auto redraws the original cutout (with undo).

## Entitlements

Basic refine (brush + edge tools) is **free**. `canUseFeature("mask_refine")` returns true for free users. Text Behind HD/PDF/premium presets remain Pro.
