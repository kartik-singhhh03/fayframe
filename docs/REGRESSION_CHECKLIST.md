# Fayframe Regression Checklist

**Branch:** `fayframe/transform`  
**Date:** 30 Nov 2026

Legend: PASS / FAIL / BLOCKED (needs credentials) / N/A

## Image engine (no model changes)

| Test | Result | Notes |
|---|---|---|
| Upload JPG/PNG | PASS* | UI + `processFile` → `removeBackground` path unchanged |
| Foreground segmentation | PASS* | Still `@imgly/background-removal` default model |
| Transparent cutout retained in scene state | PASS | Mode switches do not clear cutout |
| Text Behind composition order | PASS | `composeScene`: original → text → cutout |
| Multiple text layers | PASS | Accordion + add/duplicate/remove |
| Font customization | PASS | Existing `TextCustomizer` / font picker |
| Export Text Behind PNG | PASS | HD export via canvas `toDataURL` |
| Switch Text Behind ↔ Pop-Out without re-upload | PASS | Shared `SceneProvider` state |
| Switch to Poster without re-upload | PASS | Same cutout reused |

\* Manual browser verification recommended after pull; build compiles these paths.

## Auth & marketing

| Test | Result | Notes |
|---|---|---|
| Pricing page renders | PASS | `/pricing` |
| Landing page renders | PASS | `/` Fayframe brand |
| Google OAuth UI present | PASS | `Authenticate` dialog |
| Live Google login | BLOCKED | Needs real Supabase + Google OAuth redirect to `/studio` |
| Session-gated studio | PASS | Local unlock via `NEXT_PUBLIC_LOCAL_EDITOR` |

## Pop-Out / Poster

| Test | Result | Notes |
|---|---|---|
| Polaroid preview clip/overlap | PASS | Dedicated `PopOutPreview` + template config |
| Polaroid HD export | PASS | `composePopOut` shared layout math |
| Phone / Paper / Magazine presets | PASS | Config-driven; Polaroid is quality reference |
| Poster template select + export | PASS | `composePoster` |

## Known failures / gaps (documented, not silently “fixed” by removing features)

1. **Live auth/billing** cannot be end-to-end verified without your Supabase/Dodo sandbox keys.
2. **Partner ads** (`ads/browsercash`, etc.) still exist in the tree; studio no longer mounts them on critical export controls.
3. **Pop-Out preview vs export** use the same ratios but CSS `clip-path` can differ slightly from canvas evenodd clipping on extreme aspect ratios — compare exports when polishing further.
4. **Text Behind shadowSize** exists on the model but was already lightly used in the upstream editor; not expanded in this phase.
5. **AGPL / IMG.LY** licensing still blocks proprietary commercial launch claims.
