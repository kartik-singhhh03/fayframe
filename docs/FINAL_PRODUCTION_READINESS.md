# Final production readiness

**As of:** 2026-12-04

## Scorecard

| Area | Result | Notes |
| --- | --- | --- |
| Typecheck | PASS | |
| Lint | PASS | Existing warnings only |
| Unit/smoke tests | PASS | billing, seo, mask, sponsorship, presence |
| Production build | PASS | Local `next build` |
| Brand wordmark fit | PASS | ResizeObserver auto-fit |
| Portrait demos clean | PASS | No green-face assets |
| Security migrations | PASS | RLS + sponsor view hardening applied |
| Health endpoint | PASS | `/api/health` |
| Cron housekeeping | PASS | Daily Hobby `/api/cron/housekeeping` via `CRON_SECRET`; holds/visibility use DB time |
| Env example / docs | PASS | |
| Next.js supported LTS | **BLOCKED** | On 14.2.8; upgrade to 15/16 required for long-term support |
| Vercel Preview deploy | **NOT TESTED** | Requires authenticated Vercel project promote |
| Live payments | **BLOCKED** | Gates intentionally false |
| Full CSP enforce | NOT TESTED | |
| Durable rate limits | PARTIAL | Process memory Map — fine for soft limits only |
| Bundle analysis | NOT TESTED | |
| E2E on Preview | NOT TESTED | |

## Critical blockers before calling “production-ready”

1. Upgrade path off unsupported Next.js 14 (prefer **15.5 Maintenance LTS** then 16).
2. Successful **Vercel Preview** QA with real OAuth callbacks.
3. Domain + env assignment for Production.
4. Explicit approval before enabling live Dodo.

## Safe to do now

- Merge/push this branch for Preview experiments.
- Share marketing site and free tools.
- Keep Pro/Sponsor live gates off.
