# Fayframe — Vercel Hobby Cron Fix Report

**Date:** 2026-12-04  
**Goal:** Deploy on Vercel Hobby without hourly crons; keep ten-minute holds and sponsor visibility correct via database time.

## Original invalid cron

```json
{ "path": "/api/cron/sponsor-expiry", "schedule": "0 * * * *" }
```

Hobby rejects this because it runs more than once per day.

## New Vercel cron schedule

```json
{
  "crons": [
    {
      "path": "/api/cron/housekeeping",
      "schedule": "0 4 * * *"
    }
  ]
}
```

- Single daily job at 04:00 UTC.
- Housekeeping only (stale records, presence purge, temp logo cleanup).
- `/api/cron/sponsor-expiry` kept as a compatibility alias to the same handler.

## Tasks moved to database-time checks

| Concern | Mechanism |
| --- | --- |
| Ten-minute slot holds | `sponsor_reserve_slot` + `sponsor_release_expired_holds` use `held_until <= now()` with `FOR UPDATE` |
| Slot picker display | `effectiveSlotStatus()` treats expired holds as `available` immediately |
| Public sponsor visibility | `sponsor_public_active` requires `campaign_end > now()`, active ownership, non-null logo |
| Paused / expired creatives | Excluded by status + campaign_end filters without waiting for cron |
| Presence counts | `presence_active_count` filters `last_seen` window; heartbeat deletes stale rows |
| Late payment after reassignment | Webhook marks `slot_conflict_refund`, idempotent refund claim, cancel subscription, notify admin + advertiser |

## Sponsor expiration behaviour

- Live queries exclude expired `campaign_end` and non-active statuses.
- Daily housekeeping marks stale `active`/`paused`/`cancel_at_period_end` rows as `expired` and frees matching slots.
- Visibility remains correct even if housekeeping has not run.

## Slot reservation correctness

- Expired holds released inside the reservation transaction before ownership assignment.
- Concurrent advertisers cannot share a slot (`FOR UPDATE` + status checks).
- Delayed Dodo payment when another owner holds the slot → no publish, conflict refund path, duplicate-refund guarded via `refund_status`.

## Presence

- Durable `presence_sessions` table; opaque hashed keys only.
- Active window enforced in SQL (`last_seen`).
- Bots rejected at heartbeat/count APIs.
- Daily housekeeping deletes rows older than 10 minutes (count accuracy does not depend on cron).

## Cron authentication

- `Authorization: Bearer $CRON_SECRET` required.
- Missing/wrong secret → `401`.
- Node.js runtime, `maxDuration=60`, `Cache-Control: no-store`.
- DB advisory xact lock prevents overlapping housekeeping work.

## Test results

| Check | Result |
| --- | --- |
| `vercel.json` parse / single daily cron | PASS (`0 4 * * *`) |
| Unauthorized housekeeping | PASS (`401`) |
| Bad bearer token | PASS (`401`) |
| Migration `20261204_08_hobby_cron_db_time.sql` applied | PASS |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS (existing warnings only) |
| `npm test` | PASS (includes `test-hobby-cron`) |
| `npm run build` | PASS (after clean `.next`) |
| Vercel Preview deploy from this agent | SKIPPED — CLI project link not verified; no production deploy |

## Manual Vercel settings still required

1. Set `CRON_SECRET` in Preview/Production.
2. Redeploy so Hobby accepts the single daily cron (`/api/cron/housekeeping`).
3. Migration `20261204_08_hobby_cron_db_time.sql` is applied on the linked Supabase project; re-apply on any other environments.
4. Do **not** re-add hourly schedules; do **not** auto-promote to production unless requested.
