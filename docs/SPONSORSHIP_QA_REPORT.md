# Sponsorship QA report

## Automated

| Test | Result |
|------|--------|
| `node scripts/test-sponsorship.mjs` | Run with `npm test` |
| URL validation (https / javascript / localhost) | Covered in script |
| Status transition guards | Covered in script |
| Pricing constants USD/INR | Covered in script |
| Webhook Pro isolation (code review) | PASS — sponsorship branch before grantPro |

## Integration / sandbox

| Item | Status |
|------|--------|
| Apply migration in project Supabase | **NOT TESTED** (requires your project) |
| Create Dodo sponsor product + discount | **BLOCKED** — needs dashboard IDs |
| Sandbox checkout + webhook | **NOT TESTED** — needs keys |
| Dual reservation race | **NOT TESTED** — RPC present |
| Admin approve/reject/refund | **NOT TESTED** — needs live data |
| Playwright full E2E | **NOT TESTED** — Playwright not a first-class dep |

## Build / typecheck / lint

Run at delivery: `npm run typecheck`, `npm run lint`, `npm run build`, `npm test`.

## Honest blockers

1. Apply SQL migration.
2. Set `DODO_SPONSOR_PRODUCT_ID` (+ discount code).
3. Create storage buckets.
4. Set `SPONSOR_ADMIN_EMAILS`.
5. Keep `DODO_SPONSOR_LIVE_ENABLED=false` until clearance.
