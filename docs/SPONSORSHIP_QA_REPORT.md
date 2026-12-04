# Sponsorship storage QA report

**Date:** 2026-12-04

| Check | Result |
| --- | --- |
| Migration applied | PASS |
| `sponsor-logos-private` exists & private | PASS |
| `sponsor-logos-public` exists & public | PASS |
| Upload API bucket preflight | PASS (code) |
| Service role not sent to browser | PASS |
| Live advertiser upload E2E with fixture | NOT TESTED in CI (requires interactive form) |
| Admin approval copy to public | Existing admin route |

## Troubleshooting
If upload says storage setup incomplete:
1. Confirm `.env.local` points at the intended Supabase project
2. Run `node scripts/apply-migrations.mjs`
3. Confirm buckets in Supabase Dashboard → Storage
4. Confirm `SUPABASE_SERVICE_ROLE_KEY` is set
