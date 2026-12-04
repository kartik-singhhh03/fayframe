# Payment test report

**Provider:** Dodo Payments  
**Environment used in development:** `test_mode` (no live credentials)

## Automated / local

| Case | Result |
|------|--------|
| Invalid `planKey` rejected | Code path — `isPlanKey` |
| Client product_id/price rejected | Code path in checkout route |
| Rate limit on checkout | In-memory limiter |
| Yearly ~30% savings marketing math | `npm run test` |
| Webhook grants only with verified unwrap | Code path |
| Return URL does not grant Pro | By design |

## Dodo sandbox (requires your keys)

| Case | Done |
|------|------|
| Monthly checkout session | ☐ |
| Yearly checkout session | ☐ |
| Payment succeeded → `paid=true` | ☐ |
| Failed payment | ☐ |
| Duplicate webhook idempotent | ☐ |
| Renewal / cancel / expire | ☐ |
| Refund / dispute revoke | ☐ |
| Portal ownership check | ☐ |
| Adaptive currency display matches charge | ☐ |
| Recurring currency persistence | ☐ |

Do **not** mark live integration tested if only mocks ran.

Full checklist: `docs/DODO_SANDBOX_TEST_CHECKLIST.md`.
