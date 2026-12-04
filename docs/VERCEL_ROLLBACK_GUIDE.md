# Rollback guide

## App deploy

1. Vercel → Project → Deployments
2. Locate last known-good Production deployment
3. **Promote to Production** / Instant Rollback

## Feature kill switches

| Switch | Effect |
| --- | --- |
| `DODO_LIVE_CHECKOUT_ENABLED=false` | Blocks live Pro checkout |
| `DODO_SPONSOR_LIVE_ENABLED=false` | Blocks live sponsor charges |
| Pause slots in admin | Removes public creatives |

## Database

- Prefer forward-fix migrations.
- Do **not** blindly rewind schema if new rows already use new columns.
- `_fayframe_migrations` tracks applied files (not client-accessible).

## Secrets

Rotate compromised keys in Vercel + Supabase + Dodo dashboards; redeploy.
