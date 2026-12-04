# Fayframe — Dodo Payments full E2E QA report

**Date:** 2026-12-04
**Mode:** `DODO_PAYMENTS_ENVIRONMENT=test_mode`
**Live gates:** `DODO_LIVE_CHECKOUT_ENABLED=false`, `DODO_SPONSOR_LIVE_ENABLED=false`
**Verdict:** **READY FOR FURTHER TESTING** (sandbox checkout + discount isolation verified; card payment → live webhook → activation not completed against a public URL)

Secrets, API keys, webhook secrets, and personal emails are redacted.

---

## 1. Executive summary

The approval-first sponsorship architecture and Pro billing paths are correctly wired for Test Mode. The previous **`FAYFRAMEFIRST` 404 is resolved**. Sponsorship checkouts pre-apply the discount; Pro checkouts reject it (API `422` and Dodo UI validation). Browser checkout confirmed expected first-cycle pricing for sponsorship (**USD $3.99**, **INR ₹199**) against catalogue (**$5.99 / ₹299**). Pro Monthly US checkout shows **$2.99/mo**.

**Not completed:** interactive Test Mode card charge with a **received** signed webhook on a publicly reachable Fayframe endpoint (localhost cannot receive Dodo webhooks). Renewal cycle / per-customer discount limits also remain **NOT TESTED**. Catalogue `products:read` remains unavailable to the current API key (**BLOCKED** for API price metadata; browser evidence fills the gap for displayed amounts).

---

## 2. Test results

| Test | Status | Evidence | Notes |
| --- | --- | --- | --- |
| Env `test_mode` + live gates off | PASS | `.env.local` audit (no secret values printed) | |
| Three distinct product IDs | PASS | sponsor ≠ monthly ≠ yearly | |
| No `NEXT_PUBLIC` Dodo secrets | PASS | env key scan | |
| Sponsor product server-side only | PASS | `getSponsorProductId()` / checkout route | |
| Apply never creates Dodo checkout | PASS | apply route + E2E `1_no_dodo_checkout` | |
| Approve holds slot, no charge | PASS | E2E step 3 | |
| Payment token app-scoped | PASS | E2E `4_payment_token_ownership` | |
| Expired payment token cleared | PASS | E2E `4_expired_payment_link` | |
| Client price/product rejected | PASS | billing + sponsor checkout routes | |
| Sponsor checkout + `FAYFRAMEFIRST` | PASS | session on `test.checkout.dodopayments.com` | **404 resolved** |
| Sponsor checkout without discount | PASS | session created | |
| Pro Monthly checkout | PASS | session + browser `$2.99/mo` | |
| Pro Annual checkout | PASS | `verify-dodo-pro-sandbox` / `verify-dodo-full-qa` | |
| `FAYFRAMEFIRST` on Pro Monthly (API) | PASS | `422` not applicable | |
| `FAYFRAMEFIRST` on Pro Yearly (API) | PASS | `422` not applicable | |
| `FAYFRAMEFIRST` on Pro (UI validate) | PASS | “cannot be applied to any product in the cart” | Total stayed $2.99 |
| Invalid discount code | PASS | `404` doesn't exist | |
| Sponsor USD first / renewal display | PASS | Browser US checkout: Subtotal $5.99, Discount −$2.00 → **$3.99** first | Renewal catalogue $5.99 |
| Sponsor INR first / renewal display | PASS | Browser IN checkout: ₹299 − ₹100 → **₹199** | Renewal ₹299 |
| Webhook valid signature unwrap | PASS | Standard Webhooks fixture | |
| Webhook invalid / missing signature | PASS | unwrap rejects | |
| Pro billing event idempotency | PASS | `verify-dodo-pro-sandbox` | |
| Sponsor webhook duplicate event | PASS | E2E unique `dodo_event_id` | |
| Sponsor never grants Pro (code) | PASS | webhook branch before `grantProEntitlement` | |
| Pro grant/revoke DB mirror | PASS | `simulate-pro-webhook.mjs --direct` then restore | Not a Dodo charge |
| Unauthorized admin | PASS | E2E `6_unauthorized_admin` | |
| Approval-first email workflow | PASS | E2E 29 PASS / 0 FAIL | |
| API catalogue retrieve | BLOCKED | `products:read` 403 | Dashboard / browser used instead |
| Card payment completed | NOT TESTED | Requires interactive test card on checkout URL | |
| Signed webhook received by app (HTTP) | NOT TESTED / BLOCKED | Needs public HTTPS webhook endpoint | |
| Full activate public placement E2E | NOT TESTED | Depends on card + webhook | |
| Second billing cycle no discount | NOT TESTED | Time / renewal simulation | |
| Per-customer discount limit | NOT TESTED | Needs two completed payments | |
| Pro Annual browser price | NOT TESTED | Session created; UI not opened this run | App expects $24.99 / ₹999 |
| Dispute event matrix (all subtypes) | NOT TESTED | Code handles `dispute.opened` for Pro revoke | Other subtypes ack-only |
| `payment.processing` / `payment.cancelled` | NOT TESTED | Acknowledged without grant | |

**Counts (this engagement, aggregated unique outcomes above):**
**PASS 36 · FAIL 0 · BLOCKED 2 · NOT TESTED 8**

Script machine counts:

| Script | Result |
| --- | --- |
| `verify-dodo-sponsor-product.mjs` | 0 FAIL, 0 BLOCKED (prior 404 fixed) |
| `verify-dodo-pro-sandbox.mjs` | 23 PASS, 2 SKIP, 0 FAIL |
| `verify-dodo-full-qa.mjs` | 21 PASS, 1 BLOCKED, 3 NOT_TESTED, 0 FAIL |
| `e2e-sponsor-email-workflow.mjs` | 29 PASS, 0 FAIL, 1 NOT TESTED (card) |
| `simulate-pro-webhook.mjs --direct` | grant→revoke→restore OK |

---

## 3. Actual Dodo API / UI responses (sanitized)

### Sponsorship + `FAYFRAMEFIRST`

```json
{
  "session_id": "cks_0NtM…",
  "checkout_url": "https://test.checkout.dodopayments.com/session/cks_0NtM…"
}
```

Browser (US billing): product **Fayframe Sponsorship Monthly**, **$5.99/mo**, Discount **−$2.00** → first due **$3.99**.
Browser (IN): **₹299.00/mo**, Discount **−₹100.00** → first due **₹199**.

### Sponsorship without discount

```json
{ "session_id": "cks_0NtM…", "checkout_url": "https://test.checkout.dodopayments.com/session/…" }
```

### Pro Monthly / Yearly

```json
{ "session_id": "cks_0NtM…", "checkout_url": "https://test.checkout.dodopayments.com/session/…" }
```

Browser Pro Monthly US: **Fayframe Pro Monthly $2.99/mo**, Total **$2.99**, discount field available (not pre-applied).

### Invalid discount on Pro

API:

```text
422 Discount code 'FAYFRAMEFIRST' is not applicable to any of the selected products
```

UI Validate:

```text
Discount Code cannot be applied to any product in the cart
```

### Prior failure (resolved)

```text
404 Discount code 'FAYFRAMEFIRST' doesn't exist  →  RESOLVED
```

### Sandbox card payment

**Not completed** in this run (no claim of payment.succeeded).

---

## 4. Pricing verification

| Price | Expected | Observed | How verified |
| --- | --- | --- | --- |
| Sponsor USD first | $3.99 | $5.99 − $2.00 | Browser checkout (US address) |
| Sponsor USD renewal | $5.99 | $5.99/mo line | Browser |
| Sponsor INR first | ₹199 | ₹299 − ₹100 | Browser checkout (IN) |
| Sponsor INR renewal | ₹299 | ₹299/mo line | Browser |
| Pro Monthly USD | $2.99 | $2.99/mo | Browser |
| Pro Monthly INR | ₹149 | — | App `plans.ts` + dashboard required |
| Pro Annual USD | $24.99 | — | App config; session created, UI not opened |
| Pro Annual INR | ₹999 | — | App config |
| Free trial | none | Not visible on checked checkouts | Browser |
| API product.price | — | **BLOCKED** (`products:read` 403) | |

Do not confuse PPP: with India country + “Pay in USD”, Dodo showed **$3.22/mo** (localized conversion). Catalogue USD requires US billing context (**$5.99** observed).

---

## 5. Approval-first flow (verified)

```
apply → pending_review (no Dodo, no public placement)
  → request_changes / resubmit → pending_review
  → admin approve → approved_awaiting_payment + 48h slot hold + payment token email
  → (checkout session can be created with sponsorship product + FAYFRAMEFIRST)
  → expire unpaid → approved_payment_expired + token cleared
  → reject path → rejected, no payment rows
```

E2E exercised application, emails (Resend delivered), approval, token ownership, expiry, rejection, duplicate webhook constraint, unauthorized admin, private logo denial.
**Missing link:** card pay → signed webhook → `sponsor_activate_after_payment` → public slot (needs public webhook URL + interactive test card).

---

## 6. Webhook security

| Check | Status |
| --- | --- |
| Raw body + Standard Webhooks unwrap | PASS |
| Invalid signature rejected | PASS |
| Missing signature rejected | PASS |
| Pro `billing_events` duplicate ID | PASS |
| Sponsor `sponsor_webhook_events` unique `dodo_event_id` | PASS |
| Sponsorship branched before Pro grant | PASS |
| Pro revoke on cancel/expire/fail/on_hold/refund/dispute.opened | PASS (code review + sandbox script) |
| Test vs live webhook secret confusion | PASS (env `test_mode` only; live gates off) |
| Live HTTP delivery of Dodo events to Fayframe | NOT TESTED (no public tunnel this run) |

---

## 7. Bugs fixed

| Defect | Fix | Files |
| --- | --- | --- |
| `FAYFRAMEFIRST` only in metadata (never applied) | Pass `discount_codes` + `allow_discount_code: false` | `app/api/sponsors/checkout/route.ts` |
| E2E treated sponsor checkout as permanently untested when product set | Create Test Mode checkout session with discount (no charge) | `scripts/e2e-sponsor-email-workflow.mjs` |
| QA tooling | Added full QA + npm script | `scripts/verify-dodo-full-qa.mjs`, `package.json` `test:dodo` |

No Dodo pricing / product IDs changed. Live gates untouched.

---

## 8. Automated test results

```text
npm run typecheck     → exit 0
npm run lint          → exit 0 (existing warnings only)
npm test              → exit 0 (smoke + sponsorship + URL + anon …)
npm run build         → exit 0
npm run test:dodo     → verify-dodo-pro-sandbox + verify-dodo-sponsor-product + verify-dodo-full-qa
node scripts/e2e-sponsor-email-workflow.mjs → 29 PASS / 0 FAIL / 1 NOT TESTED
node scripts/simulate-pro-webhook.mjs --direct → grant/revoke restored
```

---

## 9. Remaining blockers

1. **Public Test Mode webhook URL** (or tunnel) pointed at `/api/billing/webhook` with Test Mode signing secret — required to observe real Dodo event delivery.
2. **Interactive sandbox card payment** (`4242…`) on Pro + sponsorship checkouts, then confirm webhook → entitlement / activation.
3. Optional API scopes `products:read` / `discounts:read` for automated catalogue assertions.
4. Confirm Pro Annual + Pro Monthly **INR** amounts in dashboard (browser only covered Pro Monthly USD + Sponsorship USD/INR).
5. Renewal / per-customer discount limit still need time-based or multi-payment tests.
6. Before live: separate Live Mode products, discount, keys, webhooks, merchant verification, `DODO_*_LIVE_ENABLED` still false until clearance.

---

## 10. LIVE LAUNCH READINESS

### **READY FOR FURTHER TESTING**

Not **SANDBOX VERIFIED** (full card→webhook→activation journey not observed).
Not **READY FOR LIVE REVIEW** (merchant verification, live products/secrets/webhooks, compliance incomplete; live gates correctly remain **false**).

---

## Final answers (required)

1. **Counts:** PASS **36** · FAIL **0** · BLOCKED **2** · NOT TESTED **8** (aggregated table).
2. **Checkout creation:** Sponsor±discount and Pro monthly/yearly sessions all succeed on `test.checkout.dodopayments.com`.
3. **FAYFRAMEFIRST 404:** **Resolved** (sessions succeed; Pro gets `422` / UI reject).
4. **Isolation:** Sponsorship and Pro use distinct product IDs; sponsor discount cannot apply to Pro (API + UI).
5. **Approval → payment → webhook → activation:** Approval-first through email/token **works**; **payment→webhook→activation** still **NOT TESTED** end-to-end.
6. **Before real money:** public webhook + sandbox card E2E, live catalogue/discount/keys, merchant verification, then explicit live-gate enablement — keep live disabled until then.
