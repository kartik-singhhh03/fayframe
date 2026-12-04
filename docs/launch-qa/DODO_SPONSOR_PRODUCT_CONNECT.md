# Dodo sponsorship product — connect & verify

**Date:** 2026-12-04 (updated after FAYFRAMEFIRST creation)
**Mode:** `DODO_PAYMENTS_ENVIRONMENT=test_mode`
**Live gates:** `DODO_SPONSOR_LIVE_ENABLED=false`, `DODO_LIVE_CHECKOUT_ENABLED=false`
**Script:** `node scripts/verify-dodo-sponsor-product.mjs`
**Full QA:** `docs/launch-qa/DODO_FULL_E2E_QA_REPORT.md`

## Status

| Item | Result |
| --- | --- |
| `DODO_SPONSOR_PRODUCT_ID` | Configured (server-only) |
| `discount_codes: ["FAYFRAMEFIRST"]` + `allow_discount_code: false` | Wired in `app/api/sponsors/checkout/route.ts` |
| Sponsorship + discount checkout | **PASS** — `test.checkout.dodopayments.com` |
| Sponsorship plain checkout | **PASS** |
| Pro + FAYFRAMEFIRST | **PASS reject** — API `422` not applicable; UI “cannot be applied to any product” |
| Browser USD pricing | **$5.99 − $2.00 → $3.99** first |
| Browser INR pricing | **₹299 − ₹100 → ₹199** first |
| Prior `404 Discount code doesn't exist` | **RESOLVED** |

## Remaining

- Card payment + signed webhook → activation (needs public webhook URL)
- Keep live gates false until clearance
