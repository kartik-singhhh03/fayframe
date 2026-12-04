# Fayframe — Production Pro Checkout Gate Diagnosis

**Date:** 2026-12-05 (updated — merchant readiness + MERCHANT_NOT_LIVE)  
**Surface:** https://fayframe.com/pricing  
**Constraint:** Do **not** enable live checkout. Keep `DODO_LIVE_CHECKOUT_ENABLED=false` and `DODO_SPONSOR_LIVE_ENABLED=false`. No live charges, no product/webhook/discount edits. No automatic Production promote.

---

## Verdict

| Question | Answer |
|----------|--------|
| Why did authenticated Live checkout fail with Get Pro enabled? | Dodo returned **HTTP 403 `MERCHANT_NOT_LIVE`** — “Live payments not enabled for merchant”. App gates/env alone do **not** mean merchant Live approval. |
| Why can UI show Get Pro while merchant cannot charge? | Prior formula treated `live_mode` + `DODO_LIVE_CHECKOUT_ENABLED=true` as available. **Fixed:** fail-closed on explicit merchant / products / webhook operator confirms. |
| Current operator intent | Gates set back to **false** in Vercel (user-confirmed). Redeploy still required for runtime to match. |
| Live charges attempted this session? | **NO** |

---

## 1. Separated readiness concepts (A–F)

| Code | Concept | How Fayframe represents it |
|------|---------|----------------------------|
| **A** | Environment configured | `dodoConfigured` + `paymentsEnvironment` (`DODO_PAYMENTS_API_KEY`, `DODO_PAYMENTS_ENVIRONMENT`) |
| **B** | Application checkout gate | `liveProCheckout` / `liveSponsorCheckout` (`DODO_*_LIVE_ENABLED === "true"`) |
| **C** | Merchant approval confirmed | `DODO_MERCHANT_LIVE_CONFIRMED=true` → `merchantVerification=operator_confirmed` (default **unconfirmed**) |
| **D** | Live products verified | `DODO_LIVE_PRODUCTS_VERIFIED=true` + product ID presence → catalogue `operator_verified` (else `id_present_unverified` / `id_missing`) |
| **E** | Live webhook verified | `DODO_LIVE_WEBHOOK_VERIFIED=true` + webhook secret present |
| **F** | Actual checkout available | `proCheckoutAvailable` / `sponsorCheckoutAvailable` — **all** required Live confirms + IDs + gates |

**Live Pro availability (fail-closed):**

```
dodoConfigured
&& product IDs present
&& liveProCheckout
&& DODO_MERCHANT_LIVE_CONFIRMED
&& DODO_LIVE_PRODUCTS_VERIFIED
&& DODO_LIVE_WEBHOOK_VERIFIED
```

Test mode does not require C/D/E operator flags (sandbox path).

Admin UI: `/admin/billing-readiness` (checklist only; no secrets).

---

## 2. MERCHANT_NOT_LIVE handling

| Behavior | Implementation |
|----------|----------------|
| Detect | `isMerchantNotLiveError()` matches `MERCHANT_NOT_LIVE` / “Live payments not enabled for merchant” |
| API response | Controlled **403** + customer copy; `code: "merchant_not_live"` for ops |
| Logs | `checkout_blocked` with reason `merchant_not_live` (no raw secrets) |
| Retry | No automatic retry of the same Live checkout |
| Entitlements | Not granted (checkout session never created successfully) |
| Sponsorships | Same handling; no activation on failure (existing restore-to-awaiting-payment on create failure remains) |
| Pricing toast | `sanitizeCheckoutClientError` strips provider/raw errors |

---

## 3. Pricing / customer UX

- Pricing defaults **`checkoutAvailable=false`** until `/api/health` confirms `proCheckoutAvailable === true` (fail-closed).
- Unavailable banner + disabled buttons while blocked; free tools stay linked.
- **Get Pro when signed out:** redirects to `/account?next=/pricing` with Google sign-in (no toast-only dead end).
- Raw Dodo errors are never shown to customers.

---

## 4. Founder footer

Shared `SiteFooter`:

- Copy: **Built by Kartik Singh**
- LinkedIn + X icon buttons (`react-icons/fa6`), `aria-label`, `rel="noopener noreferrer"`, `target="_blank"`
- Used on homepage, pricing, account, advertise, privacy, terms, remove-background

---

## 5. Production runtime notes

### Earlier probe (before user set gates false)

`/api/health` had shown `liveProCheckout=true`, `liveSponsorCheckout=true`, `proCheckoutAvailable=true`, and authenticated Live checkout hit Dodo → **MERCHANT_NOT_LIVE**.

### Operator correction

User set gates to **false**. **Redeploy Production** so the running deployment picks up env values. Do not assume the current deployment already reflects the change until health is rechecked after redeploy.

### After this code ships + redeploy (expected with gates false + confirms unset)

| Check | Expected |
|-------|----------|
| `proCheckoutAvailable` | `false` |
| `merchantVerification` | `unconfirmed` (if `live_mode`) |
| Pricing buttons | Temporarily unavailable |
| `POST /api/billing/checkout` | **403** controlled unavailable (before Dodo call) |

New env names (all default false; document in `.env.example`):

- `DODO_MERCHANT_LIVE_CONFIRMED`
- `DODO_LIVE_PRODUCTS_VERIFIED`
- `DODO_LIVE_WEBHOOK_VERIFIED`

---

## 6. QA matrix (this session)

| Test | Result |
|------|--------|
| Unauthenticated Get Pro → account Google sign-in | **PASS** (code: redirect `/account?next=…`) |
| Authenticated Pro while gate / readiness false | **PASS** (API uses `proCheckoutAvailable`; 403; no Dodo call) |
| Simulated MERCHANT_NOT_LIVE | **PASS** (`scripts/test-checkout-readiness.mjs`) |
| Sponsorship while readiness false | **PASS** (sponsor route uses `sponsorCheckoutAvailable`) |
| Verified sandbox checkout | **NOT RE-RUN** this pass — gates remain false; Test Mode path unchanged when env is `test_mode` |
| No entitlement on checkout failure | **PASS** by design (no session / no webhook success path) |
| No sponsor activation on checkout failure | **PASS** by design |
| Live gates enabled this session | **NO** |

---

## 7. Remaining before real Live Pro

1. Complete Dodo **merchant Live enablement** (dashboard — not just API keys).
2. Confirm three Live products **Active**; set `DODO_LIVE_PRODUCTS_VERIFIED=true` only then.
3. Verify Live webhook delivery; set `DODO_LIVE_WEBHOOK_VERIFIED=true`.
4. Set `DODO_MERCHANT_LIVE_CONFIRMED=true` only after Dodo confirms Live payments.
5. Keep both `DODO_*_LIVE_ENABLED=false` until steps 1–4 are true.
6. Redeploy; confirm `/api/health` + `/admin/billing-readiness`.
7. Only then flip Pro (and later sponsor) gates intentionally.

---

## Bottom line

App feature flags and env population **never** proved merchant Live approval. Production already demonstrated **`MERCHANT_NOT_LIVE`**. Readiness is now fail-closed on explicit operator confirms; provider errors are sanitized; Get Pro sends signed-out users to Google sign-in; founder footer attribution is fixed. **Do not enable Live checkout gates** until Dodo merchant Live is actually approved.
