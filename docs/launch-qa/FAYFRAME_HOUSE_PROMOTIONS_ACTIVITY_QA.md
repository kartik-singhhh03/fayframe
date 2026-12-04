# Fayframe — House Promotions + Activity Counter QA

**Date:** 2026-12-04
**Live gates (unchanged):** `DODO_PAYMENTS_ENVIRONMENT=test_mode`, `DODO_LIVE_CHECKOUT_ENABLED=false`, `DODO_SPONSOR_LIVE_ENABLED=false`

---

## 1. Architecture implemented

### House Promotions
- Separate table `house_promotions` (not paid `sponsor_applications` / `sponsor_slots`).
- Admin CRUD via `/api/admin/house-promotions` + logo upload `/api/admin/house-promotions/logo`.
- Authorization: existing `SPONSOR_ADMIN_EMAILS` allowlist through `requireSponsorAdmin()`.
- Public fill: `mergeHouseIntoSlots()` only fills **empty** `available`/`held` cells — never displaces paid `active` creatives.
- Badge: paid → `Sponsored`; house → `Featured by Fayframe`.
- No Dodo checkout, subscription, payment, Pro entitlement, or paid-status mutation.

### Activity
- Public badge (`LiveActivity`): default **demo_preview** — animated `People Using · N` (1–100).
- Admin setting `app_settings.activity_display_mode` ∈ `demo_preview` | `live_count`.
- Presence: hashed visitor keys + server timestamps; HttpOnly signed cookie `ff_vid`.
- Active window: **5 minutes** (`presence_active_count` / `presence_active_breakdown`).
- Admin Live Activity: real DB counts only (never random).

---

## 2. Database schema and migration

**File:** `supabase/migrations/20261204_12_house_promotions_activity.sql`

| Object | Purpose |
| --- | --- |
| `house_promotions` | Internal promotions + schedule/status |
| `house_promotion_audit_log` | Admin action audit |
| `app_settings` | `activity_display_mode` (default `demo_preview`) |
| `presence_sessions.is_authenticated` | Auth vs anon breakdown |
| RPCs | `house_promotions_public_list`, updated `presence_heartbeat`, `presence_active_count` (5m), `presence_active_breakdown` |

**Applied to linked Supabase project:** **PASS** (`scripts/apply-house-promotions-migration.mjs` → `MIGRATION_OK`)

---

## 3. Admin routes and authorization

| Route | Auth |
| --- | --- |
| `GET/POST /api/admin/house-promotions` | `requireSponsorAdmin` → 403 otherwise |
| `POST /api/admin/house-promotions/logo` | admin only; PNG/JPEG/WebP magic-byte check |
| `GET/POST /api/admin/activity` | admin only; mode switch + live metrics |
| UI `/admin/house-promotions` | Client + API 403 |
| UI `/admin/live-activity` | Client + API 403 |
| Shared nav | Paid Sponsors · House Promotions · Live Activity |

**Anonymous admin API probe:** **PASS** (403 on house-promotions + activity)

---

## 4. House Promotions CRUD results

| Check | Result |
| --- | --- |
| Create active via service role | **PASS** |
| Draft hidden from `house_promotions_public_list` | **PASS** |
| Future scheduled hidden | **PASS** |
| Pause hides immediately | **PASS** |
| Cleanup / delete | **PASS** |
| Admin UI create with signed-in allowlisted user | **NOT TESTED** (no automated browser admin session in this run) |
| Logo upload path (admin multipart) | **PASS** (code + validation unit); live upload **NOT TESTED** without admin session |

---

## 5. Public showcase integration

| Check | Result |
| --- | --- |
| `mergeHouseIntoSlots` never displaces paid active | **PASS** (unit) |
| Preferred slot / auto-fill empty cells | **PASS** (unit) |
| Unavailable slots skipped | **PASS** (unit) |
| `/api/sponsors/slots` merges house | **PASS** (wired) |
| `SponsorCard` badge differentiation | **PASS** (unit + code) |
| Live homepage with created house promo visible | **NOT TESTED** after cleanup (create→view cycle left for admin UI) |

---

## 6. Paid sponsor isolation

| Check | Result |
| --- | --- |
| House code paths contain no Dodo checkout | **PASS** |
| Paid sponsor tables/webhooks untouched by house CRUD | **PASS** (separate tables) |
| Existing sponsor anon RLS suite | **PASS** (`test-sponsor-public-anon.mjs`) |
| Live gates remain false / test_mode | **PASS** |

---

## 7. Activity preview implementation

| Check | Result |
| --- | --- |
| Label `People Using` + animated orange dot | **PASS** (component) |
| Values 1–100 with variable 2–6s interval | **PASS** (unit + component) |
| Client mount init (hydration-safe) | **PASS** |
| Hidden-tab pause / cleanup on unmount | **PASS** (code) |
| `prefers-reduced-motion` | **PASS** (CSS + component) |
| Demo mode never uses admin analytics number | **PASS** (`/api/presence/count` returns `count: null` in demo) |

---

## 8. Presence tracking architecture

| Piece | Detail |
| --- | --- |
| Cookie | Signed `ff_vid` (uuid.hmac), HttpOnly, SameSite=Lax |
| Heartbeat | `POST /api/presence/heartbeat` — server timestamp via RPC; rate-limited |
| Storage | `presence_sessions.session_key` = SHA-256(visitor id) |
| Active definition | Distinct keys with `last_seen >= now() - 5 minutes` |
| Cleanup | Delete rows older than 48h inside heartbeat RPC (bounded) |
| Auth flag | Optional `is_authenticated` from Supabase session on heartbeat |

---

## 9. Admin active visitor count verification

| Check | Result |
| --- | --- |
| `presence_active_breakdown` returns real totals | **PASS** (`{ total: 2, authenticated: 0, anonymous: 2 }` observed) |
| Admin GET `/api/admin/activity` unauthenticated | **PASS** (403) |
| Admin GET with allowlisted session | **NOT TESTED** (no signed-in admin browser automation) |
| Public live_count mode | Implemented; switch requires admin POST — **NOT TESTED** end-to-end |

---

## 10. Privacy and retention

- Privacy policy updated (`app/privacy/page.tsx`) — short-lived hashed presence, 5-minute activity window, ~48h retention, demo vs live disclosure.
- No raw IP stored for presence feature (IP used only for in-memory rate limit key).
- Public clients cannot SELECT `presence_sessions` or `house_promotions` tables directly (REVOKE + RPC).

---

## 11. Demo / live mode switching

| Mode | Public behaviour |
| --- | --- |
| `demo_preview` (default) | Animated 1–100 “People Using”; real count private to admin |
| `live_count` | Real DB count as “Active visitors”; unavailable state if DB fails (no fabricated fallback) |

Persisted in `app_settings` (service role / admin API only).

---

## 12. Edge cases tested

| Case | Result |
| --- | --- |
| Invalid URL / javascript: blocked by shared HTTPS validator | **PASS** (unit) |
| SVG / non-image logo rejected for house uploads | **PASS** (unit) |
| Start after end constrained in DB + validation | **PASS** (schema + validators) |
| Occupied paid slot not displaced | **PASS** |
| Draft / scheduled future / paused hidden | **PASS** (DB E2E) |
| Anonymous admin CRUD | **PASS** (403) |
| Concurrent reorder | Implemented sequentially; stress race **NOT TESTED** |
| Storage failure path | Returns 502 from logo route — **NOT TESTED** live |

---

## 13. Security testing

| Check | Result |
| --- | --- |
| No client `isAdmin` trust for writes | **PASS** |
| Service role not in frontend bundles | **PASS** (server libs/routes only) |
| Presence cookie HMAC tamper rejection pattern | **PASS** (unit) |
| Client cannot supply `last_seen_at` | **PASS** (RPC sets `now()`) |
| Dodo live flags unchanged | **PASS** |

---

## 14. Build and regression

| Command | Result |
| --- | --- |
| `npm run typecheck` | **PASS** |
| `npm run lint` | **PASS** (existing warnings only) |
| `npm test` | **PASS** (includes new house/activity suite) |
| `npm run build` | **PASS** (admin APIs listed in route table) |
| `scripts/verify-house-promotions-e2e.mjs` | **PASS** |
| Migration apply | **PASS** |

---

## 15. Remaining blockers / NOT TESTED

| Item | Status |
| --- | --- |
| Signed-in admin UI create → homepage card with FEATURED badge | **NOT TESTED** (needs allowlisted Google session) |
| Live logo multipart upload through admin UI | **NOT TESTED** |
| Toggle `live_count` and confirm public badge shows real total | **NOT TESTED** |
| Concurrent admin reorder stress | **NOT TESTED** |
| Production deploy of new routes + privacy copy | **BLOCKED** until deploy |

---

## Verdict summary

| Area | Verdict |
| --- | --- |
| House promotions data model + isolation from paid sponsors | **PASS** |
| Public merge rules (no paid displacement) | **PASS** |
| Admin API authorization (anonymous) | **PASS** |
| Activity demo badge implementation | **PASS** |
| Real admin presence metrics (DB-backed) | **PASS** (breakdown RPC verified with live rows) |
| Full admin UI click-through | **NOT TESTED** |
| Payment safety | **PASS** — gates remain off; no Dodo/product changes |

**Overall:** Implementation and automated/DB verification are in place. Remaining work is interactive admin session testing and production deploy.
