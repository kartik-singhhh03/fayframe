# Export alpha quality

## Pipeline

1. IMG.LY cutout (RGBA blob) → optional MaskEditor PNG data URL.
2. `exportCutout` (`lib/editor/cutout-export.ts`) draws into a fresh canvas.
3. Encode:

| Format | Alpha | Notes |
|--------|-------|-------|
| PNG | Kept | `clearRect` then draw; `toDataURL("image/png")` |
| WebP | Kept | Same clear + draw; quality slider |
| JPEG | None | Solid `jpegBackground` fill first, then draw |

## Original dimensions

When target size equals source size, image smoothing is **disabled** and the cutout is drawn 1:1 to avoid softening alpha fringes.

Resized exports use high-quality smoothing and contain-fit letterboxing (transparent for PNG/WebP, background colour for JPEG).

## Premultiplied vs straight

Canvas 2D typically stores straight alpha. We do not invent a separate premultiply pass. Edge halo cleanup in MaskEditor replaces fringe RGB from opaque neighbours while preserving alpha — a local, reversible decontamination, not a global colour wash.

## Limitations (honest)

- Complex hair and translucent fabric can still fringe after automatic segmentation.
- Decontamination helps matte colour on soft edges; it cannot invent missing hair strands.
- WebP/PNG alpha depends on browser encoder support.
- We do not claim AI “enhancement” upscales.
