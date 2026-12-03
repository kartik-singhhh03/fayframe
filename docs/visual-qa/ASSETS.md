# Fayframe Asset System — licences & requirements

## Procedural (shipped, original)

| Asset | Source | Licence |
|-------|--------|---------|
| Polaroid paper frame | Canvas-drawn rounded rect + paper gradient finish | Original Fayframe |
| Studio backgrounds | Procedural linear gradients + canvas grain | Original Fayframe |
| Contact / drop shadows | Canvas ellipse + shadowBlur | Original Fayframe |
| Polaroid caption type | System Georgia stack | System fonts |

## Required but not yet shipped

| Asset | Path | Spec | Licence rule |
|-------|------|------|--------------|
| Held-hand overlay | `public/assets/frames/held-hand-overlay.png` | Transparent PNG, hand gripping bottom-left of Polaroid silhouette, ≥2000px wide, neutral lighting | Commercial-use licence only (purchase or original shoot). **Do not** use Midjourney unpaid / random web crops / brand stock without rights. |

Until the hand overlay exists, **Held Polaroid** ships as: full-bleed user photo + paper frame portal + bottom/side subject breakout (no illustrated hand).

## Forbidden

- Copying files from `docs/design-references/target/` into product assets
- Apple / Samsung logos or trademarked device skins
- Vogue / GQ / Harper’s Bazaar wordmarks or trade dress clones
- Paid image-generation APIs

## Folders

```
public/assets/frames/      # polaroid overlays, phone mockups (future)
public/assets/textures/    # paper grain PNGs (optional later)
public/assets/decor/       # poster SVGs (future)
```
