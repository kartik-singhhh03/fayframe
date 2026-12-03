# Text Behind Image — MVP Scope Lock

**Branch:** `fayframe/text-behind-mvp`  
**Checkpoint before lock:** `8bf3efb` (on `fayframe/transform`)  
**Date:** 2026-12-04

## Product

Fayframe launches as a **Text Behind Image** editor only.

> Make your photos stand out. Literally.

## Enabled / disabled

Controlled by `lib/config/features.ts`:

| Flag | MVP |
|------|-----|
| `textBehind` | **true** |
| `popOut` | false |
| `posterStudio` | false |
| `aiPoster` | false |
| `experimentalFrames` | false |

## Customer-facing surface

- Homepage → Text Behind messaging only  
- `/studio` → Text Behind editor only  
- Mode tabs for Pop-Out / Poster removed  
- `?mode=pop-out` / `?mode=poster` → clean disabled notice + CTA back to Text Behind  
- Pricing copy → Text Behind Free / Pro only  

## Preserved (hidden, not deleted)

- `lib/editor/popout-*`, `lib/editor/scenes/*`, `lib/editor/scene-graph/*`  
- `lib/editor/poster-compose.ts`, poster templates  
- Components under `components/studio/mode-panels.tsx` (PopOutPanel / PosterPanel remain in module)  

## Infrastructure untouched

Supabase Auth, Google OAuth, profiles/`paid`, Dodo checkout/webhooks, AdSense, Stripe legacy routes.

## Licensing blocker

AGPL-3.0 (app) + IMG.LY `@imgly/background-removal` AGPL obligations remain unresolved for proprietary commercial distribution. See launch checklist.
