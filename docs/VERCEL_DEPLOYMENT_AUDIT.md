# Vercel deployment audit

**Date:** 2026-12-04  
**Branch:** `fayframe/text-behind-mvp`  
**Framework:** Next.js App Router (native Vercel detection)

## Project configuration

| Setting | Value |
| --- | --- |
| Framework | `nextjs` (`vercel.json`) |
| Node | `22.x` (`.nvmrc` 22; Node 20 discontinued on Vercel Oct 2026) |
| Install | `npm install` (lockfile committed) |
| Build | `next build` |
| Output | Default Next.js (no static export) |
| Region | `iad1` (adjust to match Supabase region) |
| Cron | `/api/cron/housekeeping` daily (`0 4 * * *`, Hobby-safe) |

## Runtime compatibility

| Package | Installed | Notes |
| --- | --- | --- |
| next | 14.2.8 | **Unsupported** per Next.js support policy (Active LTS = 16; Maintenance = 15 through Jan 2027) |
| react / react-dom | 18.x | Next 15+ expects React 19 |
| @supabase/auth-helpers-* | 0.10 / 0.5 | Verify on Next 15 upgrade branch |
| dodopayments | 2.63.1 | Node runtime routes |
| @imgly/background-removal | 1.5.5 | **Browser only** — never bundle into API |

## Function inventory (Node.js)

| Route | Class | Auth | Cache |
| --- | --- | --- | --- |
| `/api/health` | Health | Public | no-store |
| `/api/geo` | Public read | Public | short/private |
| `/api/presence/*` | Presence | Public + bot filter | no-store |
| `/api/billing/*` | Pro checkout/webhook | Session / signature | no-store |
| `/api/sponsors/*` | Sponsor ops | Mixed | no-store |
| `/api/cron/housekeeping` | Cron (daily) | `CRON_SECRET` | no-store |

ML segmentation is **not** executed in serverless functions.

## Caching

- Hashed Next assets: framework defaults
- `/demos/*`: long cache + SWR (`next.config.mjs`)
- Account/admin/checkout/webhooks: no public CDN cache
- Sponsor public grid: short client fetch; invalidate via admin actions / expiry cron

## Blockers

1. **Next.js 14.2.8 is outside supported LTS** — plan upgrade to 15.x Maintenance or 16 Active before long-term production reliance.
2. Live Dodo gates intentionally **off**.
3. Confirm Supabase project region vs `vercel.json` `regions`.

## Evidence

- Local `npm run build` required before each Preview promote.
- Preview URL QA required before Production (see `VERCEL_PREVIEW_QA.md`).
