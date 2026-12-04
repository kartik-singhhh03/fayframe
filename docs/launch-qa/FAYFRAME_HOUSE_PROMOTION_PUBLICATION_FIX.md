# Fayframe — House Promotion Publication Fix (SnapText)

**Date:** 2026-12-05  
**Record:** SnapText (`a7351af3-2177-41af-a526-58fdd9d2d2b6`) — **not created/deleted by this fix**  
**Severity:** Production public grid empty despite ACTIVE house promotion

---

## 1. Exact root cause

**Two compounding defects:**

### A. Next.js Data Cache on Supabase service client (primary)

**Next.js App Router Data Cache was caching Supabase REST GET responses** made by `@supabase/supabase-js` inside `createServiceSupabase()`.

- `house_promotions_public_list()` is a parameterless RPC → PostgREST **GET**
- First call (before SnapText existed, or empty) was cached as `[]`
- Later activations wrote `status=active` correctly in Postgres
- Admin UI showed ACTIVE (fresh-enough admin queries)
- Public `/api/sponsors/slots` kept returning **cached empty** house list → merge never attached SnapText

| Probe | Result |
|-------|--------|
| Direct SQL / RPC | SnapText eligible |
| Node script + same service key | `count=1` |
| Next.js route same key `sb_sec…W9T7:41` | `count=0` until `cache: "no-store"` |
| Slot 3 | `available`, no paid creative |

### B. Homepage was a Client Component fetching slots in `useEffect`

`app/page.tsx` was `"use client"` and used `SponsorGridClient`, so the public grid depended on browser JS. Combined with (A), visitors saw 12 placeholders even when the DB/RPC were correct.

**Fix:** homepage is a Server Component; `SponsorGrid` server-merges paid + house on render.

### C. Admin UX gap

Admin always showed **Activate** for ACTIVE rows (looked like a no-op).

---

## 2. Existing SnapText database row (sanitized)

| Field | Value |
|-------|--------|
| id | `a7351af3-2177-41af-a526-58fdd9d2d2b6` |
| brand_name | SnapText |
| tagline | Your documents, handled. |
| status | `active` |
| preferred_slot_number | `3` (1-based) |
| sort_order | 100 |
| starts_at / ends_at | null / null |
| logo_public_url | present (PNG, HTTP 200) |
| destination_url | `https://snaptext-xi.vercel.app/` |
| archived_at | null |
| Eligible for public RPC | **yes** |

No paid sponsor rows were modified.

---

## 3. API response before / after

### Before (Production + local Next)

`GET /api/sponsors/slots` → slot 3:

```json
{ "slotNumber": 3, "status": "available", "active": null, "house": null }
```

`houseFilledCount = 0`

### After (local Next, post-fix)

```json
{
  "slotNumber": 3,
  "status": "available",
  "active": null,
  "house": {
    "brandName": "SnapText",
    "tagline": "Your documents, handled.",
    "preferredSlotNumber": 3,
    "source": "house"
  }
}
```

`houseFilledCount = 1`

Production after deploy: verify same payload on `https://fayframe.com/api/sponsors/slots`.

---

## 4. RLS and public query

- Table `house_promotions`: RLS enabled; `REVOKE ALL` from `anon`/`authenticated`
- Public read via `SECURITY DEFINER` RPC `house_promotions_public_list()` granted to `anon`/`authenticated`
- Server merge uses service role + RPC (now uncached)
- RPC filters: status in (`active`,`scheduled`), schedule window, non-empty `logo_public_url`
- Admin-only fields (`internal_notes`, audit) never returned on public slots DTO

---

## 5. Cache / revalidation changes

1. `createServiceSupabase()` now forces `fetch(..., { cache: "no-store" })`
2. `/api/sponsors/slots` sets `Cache-Control: no-store` + `runtime = nodejs`
3. Admin house mutations call `revalidatePath("/")` and `revalidatePath("/api/sponsors/slots")`

---

## 6. Admin action behavior

Status-conditional actions:

| Status | Actions |
|--------|---------|
| draft | Edit, Preview, Activate, Archive, Delete |
| scheduled | Edit, Preview, Cancel schedule (pause), Archive |
| active | Edit, Preview, **Active (disabled)**, Pause, Archive |
| paused | Edit, Preview, Resume, Archive, Delete |
| archived | Restore, Delete (confirmed) |

Activate/Resume/Pause/Archive/Save:

- Authenticated admin API
- Server validates logo on activate/resume
- Returns updated row + message only after DB update
- Toast success/error via shared `useToast`
- Banner message retained

---

## 7. Public slot allocation

Unchanged priority rules in `mergeHouseIntoSlots`:

1. Paid `active` creatives keep slots
2. House preferred slot fills only `available`/`held` empty cells
3. Remaining house fill empty cells by sort order
4. Placeholders for the rest
5. House never displaces paid; no dual brand in one cell

SnapText preferred slot **3** → public **03** when vacant.

House card: logo, name, tagline, destination HTTPS, badge **Featured by Fayframe** — not `$3.99 first month`.

---

## 8. Before / after screenshots

- Before: user-supplied Production screenshots — admin ACTIVE SnapText; homepage all placeholders including slot 03
- After (local browser a11y): link `Featured by Fayframe: SnapText — Your documents, handled.` in sponsors grid (slot 03 position; slots 01–02 and 04–12 remain placeholders)
- After (local API): `/api/sponsors/slots` slot 3 `house.brandName=SnapText`
- After (Production): **requires deploy** of this fix commit

---

## 9. Test counts

| Suite | PASS | FAIL |
|-------|------|------|
| `test-house-promotions-activity.mjs` | **14** | **0** |
| `tsc --noEmit` | **PASS** | 0 |
| Local slots API SnapText slot 3 | **PASS** | 0 |
| Production slots API post-deploy | *pending deploy* | — |
| Production homepage visual | *pending deploy* | — |

**Payment gates:** unchanged; house path has no Dodo checkout.

---

## 10. Remaining blockers

1. **Deploy this commit to Production** (branch appears to be Production Branch) so fayframe.com picks up `cache: "no-store"`.
2. After deploy: anonymous `GET https://fayframe.com/api/sponsors/slots` must show SnapText on slot 3; hard-refresh homepage.
3. Optional: click Pause/Resume once on admin to confirm toast + public disappear/reappear.
4. Logo path historically ended with a bare `.` before `.png` in storage object name — current public URL ends in `.png` and HEAD=200; monitor uploads.

---

## Fix files

- `lib/billing/entitlements.ts` — no-store fetch for service Supabase client
- `app/api/sponsors/slots/route.ts` — no-store response headers; nodejs runtime
- `app/api/admin/house-promotions/route.ts` — revalidate + activate validation + messages
- `lib/house-promotions/service.ts` — safer preferred-slot number mapping
- `components/admin/admin-house-promotions-client.tsx` — conditional actions + toasts
- `app/page.tsx` — Server Component + `force-dynamic`; renders server `SponsorGrid`
- `components/sponsors/sponsor-grid.tsx` — server-side house merge into public grid
- `components/sponsors/sponsor-grid-client.tsx` — cache:no-store fetch (advertise / fallback)
