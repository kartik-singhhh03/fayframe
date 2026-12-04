# Remove Background UX

## Empty state

Marketing page with SiteHeader, ToolSwitcher, dropzone, sample image(s), SEO sections.

## Active editing

Fixed full-viewport studio shell (`remove-bg-workspace.tsx`):

- Header: Fayframe brand, tool switcher, New image.
- Contained canvas with checker / solid preview backgrounds.
- Desktop inspector: before/after, refine, background, zoom, export.
- Mobile: bottom tabs Refine / Background / Adjust / Export + bottom sheets.

Body scroll is locked while the shell is open so the preview cannot swallow chrome.

## Refine mask modal

Shared `MaskEditor`:

- Dominant preview with custom brush cursor.
- Erase / Restore with contextual hints.
- Brush size + hardness (themed `ff-touch-range` sliders).
- Undo / Redo / Reset to auto.
- Free edge tools + presets.
- Preview backgrounds, zoom, pan (middle-mouse / Space), before/after.
- Apply refinement writes a PNG data URL; Cancel confirms if dirty.

## Free workflow

Automatic removal → refine → transparent PNG/WebP (or JPEG with solid fill) without a subscription.
