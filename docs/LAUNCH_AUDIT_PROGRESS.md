# Launch audit progress

Branch: `fayframe/text-behind-mvp`  
Date: 2026-12-04  
Live checkout gates: **remain false**

## Completed this pass

- [x] Restored homepage Text Behind depth showcase; sponsors below both product demos
- [x] Guest access tokens: SHA-256 at rest, HttpOnly cookie, expiry, guest status + exchange
- [x] Removed checkout email-only IDOR
- [x] Webhook claim/complete/fail processing statuses; reject skips duplicate refunds
- [x] Storage policy SQL snippet + setup verification notes
- [x] Extended `scripts/test-sponsorship.mjs` (token hash assertions)
- [x] Added Playwright config + homepage/advertise smokes
- [x] `/advertise` added to public SEO routes; `/advertise/status` noindex/disallow
- [x] Typecheck / lint / unit smokes executed (see `docs/launch-qa/`)

## Blocked

- Dodo sandbox end-to-end (missing `DODO_PAYMENTS_API_KEY`, `DODO_SPONSOR_PRODUCT_ID`, service role, admin emails in `.env.local`)
- Real concurrent slot reservation against live Supabase RPCs
- Full multi-browser / multi-viewport editor QA matrix
- Live payment readiness (intentionally not claimed)

## Evidence paths

- `docs/launch-qa/typecheck.txt`
- `docs/launch-qa/lint.txt`
- `docs/launch-qa/npm-test.txt`
- `docs/launch-qa/build.txt`
- `docs/launch-qa/playwright-e2e.txt`
- `docs/launch-qa/screenshots/`
- `docs/sponsorship-qa/`
