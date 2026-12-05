# Fayframe Free Download Quota Report

**Date:** 2026-12-05  
**Branch:** `fayframe/text-behind-mvp`  
**Policy:** 3 successful downloads total (shared TBI + Remove BG). Full editor access for free users. Pro required only to download after exhaustion.

---

## 1. Previous quota implementation

| Mechanism | Behavior |
|---|---|
| `profiles.images_generated` + `FREE_GENERATION_LIMIT = 2` | Counted **subject separations**, not downloads |
| Studio UI | `2 free generations left` |
| Upload gate | Previously blocked uploads when “generations” exhausted (later softened) |
| Export | Fully client-side `<a download>` — **no server download counter** |
| Editor Pro gates | Letter spacing, tilt, premium fonts, style presets locked |
| Remove BG | No generation counter; downloads unlimited |

**Root cause of unlimited downloads:** exports never hit a server-side ledger. Users could download repeatedly after one free generation.

---

## 2. New 3-download policy

- Allowance: **3 successful downloads** lifetime for free subjects.  
- Shared across Text Behind Image and Remove Background.  
- No daily / session / project / refresh reset.  
- Failed / cancelled exports do **not** consume.  
- Pro (`paid` or active/trialing subscription) = unlimited (server-verified).  
- Editing remains fully unlocked at 3, 2, 1, and 0 remaining.

---

## 3. Database / schema

Migration: `supabase/migrations/20261205_02_export_download_quota.sql`

| Object | Purpose |
|---|---|
| `export_download_usage` | Per-subject counter (`user:{uuid}` / `visitor:{sha256}`) |
| `export_download_events` | Idempotent ledger (`idempotency_key` UNIQUE) |
| `get_export_download_quota` | Read remaining |
| `consume_export_download` | Atomic FOR UPDATE + insert event |
| `merge_export_download_usage` | Visitor → user on sign-in (takes max used) |

RLS: no anon/authenticated table access — **service_role / SECURITY DEFINER only**.

`images_generated` is **not** reused.

---

## 4. Anonymous + authenticated handling

- Reuses signed HttpOnly `ff_vid` visitor cookie (HMAC).  
- Anonymous subject key: `visitor:{sha256(rawId)}`.  
- Authenticated: `user:{userId}`; merges prior visitor usage.  
- Fail-closed if service credentials / RPC unavailable (no silent unlimited).

---

## 5. Atomic enforcement + APIs

| Route | Role |
|---|---|
| `GET /api/exports/quota` | Authoritative remaining / Pro flag |
| `POST /api/exports/consume` | Consume after validated Blob; idempotency required |

Client flow: render → validate Blob → `consume` → only then trigger browser download.

---

## 6. Feature-access changes

Unlocked for free users:

- All fonts  
- Letter spacing, tilt X/Y  
- All style presets  
- PDF / HD size selection (download still counted)  
- Refine mask (already free)

Gate: **download count only**.

---

## 7. Pro upsell flow

- After 3rd successful consume → `DownloadUpsellModal` (`after_third`).  
- 4th Export click → upsell (`exhausted`); no render/download.  
- CTA: Upgrade to Pro (PayDialog / pricing). Secondary: Keep editing.

---

## 8. Autosave findings

Screenshot `Autosave failed` is independent of download quota.

| Cause | Mitigation |
|---|---|
| IndexedDB `QuotaExceededError` on large camera Blobs | Cap persist at 12 MB; label `Local save skipped (storage full)` |
| Quota mid-write | Retry metadata-only put (null image blobs) so scene isn’t wiped |
| Export independence | Autosave failure never blocks download |

---

## 9. Tests

| Suite | Result |
|---|---|
| `npx tsc --noEmit` | PASS |
| `npm run lint` | PASS |
| `npm test` (incl. `test-download-quota.mjs`) | PASS |
| `npm run build` | _(release gate)_ |
| Playwright free-upload label | Expects `free download…` copy |

---

## 10. Deployment requirements

1. Apply migration `20261205_02_export_download_quota.sql` to production Supabase **before** or with the app deploy.  
2. Ensure `SUPABASE_SERVICE_ROLE_KEY` is set on Vercel (required for quota RPCs).  
3. Deploy commit from `fayframe/text-behind-mvp`.  
4. Confirm Production build SHA matches push.  
5. Do **not** enable Dodo Live checkout as part of this change.

---

## 11. Remaining limitations

1. Without the migration applied, consume/quota APIs fail closed (downloads blocked until DB is ready).  
2. Visitor → user merge uses `GREATEST(used)` — cannot restore spent downloads.  
3. Physical Android end-to-end quota soak test is an owner step after deploy.  
4. Legacy `images_generated` / free-quota helpers remain in repo but are no longer the Studio download gate.  
