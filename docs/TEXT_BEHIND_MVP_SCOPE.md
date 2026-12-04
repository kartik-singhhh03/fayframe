# Fayframe MVP Scope

## Customer-facing products

1. **Text Behind Image** (primary) — free core editor at `/studio`
2. **Remove Background** — standalone tool at `/remove-background`

## Disabled (source may remain)

| Flag | Value |
|------|-------|
| `popOut` | false |
| `posterStudio` | false |
| `aiPoster` | false |
| `experimentalFrames` | false |

See `lib/config/features.ts`.

## Preserved

- IMG.LY on-device segmentation (shared `lib/editor/segmentation.ts`)
- Supabase Auth, Google OAuth, profiles
- Dodo Payments only
- AdSense on marketing pages (not canvas/checkout)

## Licensing

AGPL-3.0 (app) + IMG.LY `@imgly/background-removal` AGPL obligations remain. See `LICENSING_STATUS.md`.
