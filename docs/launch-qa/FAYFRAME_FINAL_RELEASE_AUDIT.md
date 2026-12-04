# Fayframe — Final Release Audit

**Date:** 2026-12-05
**Auditor role:** Release / DevOps / Next.js / payments
**Objective:** Selective git hygiene, test + build gate, safe push for Preview, Vercel/Dodo readiness without enabling live charges or AdSense.

---

## Verdict matrix

| Gate | Verdict |
|------|---------|
| CODE READY | **PASS** |
| GIT PUSH VERIFIED | **PASS** |
| PRODUCTION ENVIRONMENT VERIFIED | **BLOCKED** (Vercel CLI unauthenticated; local import file audited only) |
| DODO LIVE CONFIGURATION VERIFIED | **NOT VERIFIED** — keep `test_mode`; live resources not independently confirmed |
| PREVIEW DEPLOYMENT VERIFIED | **PENDING** — push succeeded; Preview URL not yet confirmed from this environment |
| READY FOR PRODUCTION DEPLOYMENT | **NO** |

---

## 1. Git branch

- Branch: `fayframe/text-behind-mvp`
- Upstream: `origin/fayframe/text-behind-mvp`
- Remote: `https://github.com/kartik-singhhh03/fayframe.git`
- Production Branch assignment on Vercel: **not confirmed** (CLI unauthenticated). Pushed to existing feature branch with a normal fast-forward (no force-push, no history rewrite).

## 2. Commit hash

- Release commit: `d85964fb639156f363b83484fc78f062b2d69901`
- Short: `d85964f`

## 3. Remote push status

- **PASS** — `765a9c4..d85964f` → `origin/fayframe/text-behind-mvp`
- Working tree clean for release paths after push (local env files remain untracked by design)

## 4. Files committed

Selective staging only (never `git add .`). Includes:

- Application source: `app/`, `components/`, `lib/`
- Brand + PWA assets: `public/brand/**`, favicons, OG, android/apple icons, `app/icon.png`, `app/apple-icon.png`, `app/manifest.ts`
- Migrations: `supabase/migrations/20261204_12_house_promotions_activity.sql`, `20261205_00_promo_campaigns.sql`
- Config: `.env.example`, `.env.vercel.production.example`, `.gitignore`, `package.json` (+ lockfile if changed)
- Scripts: verify/test/apply/brand/env helpers (no populated secrets)
- Docs: setup + `docs/launch-qa/*` QA reports including this file

## 5. Files excluded and reasons

| Path / class | Category | Reason |
|--------------|----------|--------|
| `.env.local` | G Sensitive | Local secrets — gitignored |
| `.env.vercel.production` | G Sensitive | Populated Production secrets — gitignored; never staged |
| `.next/`, `node_modules/`, `out/`, `dist/` | F Generated | Build/deps artifacts |
| `scripts/.tmp-*` | E Local | Temp tooling output |
| `scripts/_release-secret-scan.mjs`, `_stage-release.mjs`, `_env-key-audit.mjs` | E Local | One-off release helpers — gitignored |
| Playwright reports / screenshots / hero-screens | E Local | Already gitignored QA artifacts |
| `.vercel/` | E Local | Not linked in this workspace (`NO_VERCEL_LINK`) |

Source-art JPGs under `public/brand/ads/` **included** as documented brand deliverables (README + brand report).

## 6. Secret scan result

- Patterns scanned: `sk_live`, `sk_test`, `whsec_`, `re_`, `sb_secret_`, `service_role`, OAuth/password/token-like strings
- **Result:** No real secrets staged
- Hits in `.env.example` / docs are **placeholders only** (false positives)
- Populated env files remain untracked and unstaged

## 7. Environment variable audit

### A. Local Production import file (`.env.vercel.production`) — names + gates only

- `verify:production-env`: **PASS** — READY FOR IMPORT
- Key count: 32; blank keys: none; localhost: **no**; no `NEXT_PUBLIC_*` service-role keys
- Gates observed (values are non-secret flags):
  - `DODO_PAYMENTS_ENVIRONMENT=test_mode`
  - `DODO_LIVE_CHECKOUT_ENABLED=false`
  - `DODO_SPONSOR_LIVE_ENABLED=false`
  - `NEXT_PUBLIC_ADSENSE_ENABLED=false`
  - `NEXT_PUBLIC_ADSENSE_CMP_READY=false`
- `PRESENCE_COOKIE_SECRET`: **SET** (presence confirmed; value not printed)
- Core required names present for Supabase, Resend (`RESEND_API_KEY`, `SPONSOR_MAIL_FROM`), cron, Dodo products/discount, AdSense public flags

### B. Vercel project Production / Preview (live dashboard / CLI)

- Vercel CLI: **not authenticated** (`vercel whoami` → no credentials)
- Project link: **absent** (no `.vercel/project.json`)
- **Verdict: BLOCKED** — cannot list or mutate Production/Preview variables on Vercel from this session
- User-reported manual Production config is **not** independently re-verified against the Vercel API

### C. Website vs live-payments readiness

| Track | Status |
|-------|--------|
| A. Website production env readiness (local import file) | **READY** with payment/ad gates false |
| B. Live payment configuration readiness | **NOT READY** — still `test_mode`; Live Mode credentials/products not independently verified |

`npm run generate:production-env` was **not** run against Vercel (would risk overwriting manual dashboard values).

## 8. Dodo Production environment mode

- **Target requested:** Production `live_mode` with both checkout gates **false**
- **Action taken:** **No change** to Vercel Production (CLI blocked) and **no** local promotion to `live_mode`
- Local Production import file remains `DODO_PAYMENTS_ENVIRONMENT=test_mode`
- SDK accepts `live_mode` | `test_mode` via `lib/billing/dodo.ts`

## 9. Live credential verification

Independent Live Mode verification checklist:

| Check | Result |
|-------|--------|
| API key is Live Mode | **NOT VERIFIED** (CLI blocked; no Live API probe) |
| Webhook secret is Live endpoint | **NOT VERIFIED** |
| Pro Monthly/Yearly Live catalogue IDs | **NOT VERIFIED** (`products:read` 403 even in Test Mode) |
| Sponsorship Live product ID | **NOT VERIFIED** |
| `FAYFRAMEFIRST` exists in Live | **NOT VERIFIED** |
| Live discount scoped to sponsorship product | Test Mode: Dodo rejects code on Pro (**PASS** in sandbox); Live unknown |
| INR prices / purchase eligibility | **BLOCKED** — API lacks `products:read` |
| Live webhook URL = deployed route | **NOT VERIFIED** |

**Conclusion:** Do **not** set Production to `live_mode` until the above are confirmed in the Dodo Live dashboard (and preferably via a Live-scoped non-mutating API read).

## 10. Checkout / AdSense gate status

| Variable | Required for this release | Observed (local Production file) |
|----------|---------------------------|----------------------------------|
| `DODO_LIVE_CHECKOUT_ENABLED` | `false` | `false` |
| `DODO_SPONSOR_LIVE_ENABLED` | `false` | `false` |
| `NEXT_PUBLIC_ADSENSE_ENABLED` | `false` | `false` |
| `NEXT_PUBLIC_ADSENSE_CMP_READY` | `false` | `false` |

No live charges were completed. Checkout session creates used **test.checkout.dodopayments.com** only.

## 11. Test results (exact counts)

### Unit / smoke (`npm test`)

| Suite | Result | Notes |
|-------|--------|-------|
| smoke-billing | PASS | script ok |
| seo-smoke | PASS | script ok |
| test-mask-refinement | PASS | exit 0 |
| test-sponsorship | PASS | exit 0 |
| test-app-base-url | **18 PASS** / 0 FAIL | |
| test-presence | PASS | exit 0 |
| test-hobby-cron | PASS | exit 0 |
| test-sponsor-public-anon | PASS | exit 0 |
| test-house-promotions-activity | **14 PASS** / 0 FAIL | |
| test-adsense-config | PASS | ok |
| test-promo-campaigns | PASS | ok |
| **Aggregated PASS lines** | **36** | **0 FAIL** |

### Typecheck / lint

| Command | Result |
|---------|--------|
| `npm run typecheck` | **PASS** (exit 0) |
| `npm run lint` | **PASS** (exit 0; 2 existing warnings: `no-img-element`, `exhaustive-deps`) |

### Dodo (`npm run test:dodo` components)

| Script | Result |
|--------|--------|
| verify-dodo-pro-sandbox | **PASS** (exit 0) |
| verify-dodo-sponsor-product | **PASS** (exit 0) — static check updated for Pro campaign discounts vs FAYFRAMEFIRST isolation |
| verify-dodo-full-qa | **21 PASS**, **0 FAIL**, **1 BLOCKED** (`products:read`), **3 NOT_TESTED** (interactive card / renewal / per-customer limit) |

**Not claimed:** completed sandbox card payment, webhook delivery from Dodo dashboard, or any Live Mode charge.

### Other

| Item | Result |
|------|--------|
| `node scripts/e2e-sponsor-email-workflow.mjs` | **NOT RUN** in this pass (mutating email workflow; deferred) |
| Playwright `test:e2e` | **NOT RUN** |
| Live Vercel Preview browser QA | **PENDING** post-push |

## 12. Build results

- `npm run build`: **PASS** (exit 0)
- Routes include house promotions, promotions APIs, presence, ads.txt, billing/sponsor webhooks, studio / remove-bg / pricing

## 13. Preview URL

- **Not confirmed from this environment** (no Vercel auth; `gh` CLI unavailable; GitHub deployments API may be private).
- Expect Vercel to build Preview for branch `fayframe/text-behind-mvp` @ `d85964f`.
- Check the Vercel dashboard project Deployments tab for the Preview URL.

## 14. Browser QA results

**NOT TESTED** in this session (Preview URL not available here). Post-deploy checklist remains:

- Homepage, logos/favicon, Text Behind Image, Remove Background, Pricing
- Google auth structure, admin promotions / house / live activity, campaign banner
- Resend availability (config present), no empty AdSense gap, no internal copy
- Mobile layout, console errors, failed network calls
- Confirm gates remain false on Preview

## 15. Remaining blockers

1. **Authenticate Vercel CLI** (or dashboard export) and re-audit Production/Preview variable **names** + non-secret gates against the live project.
2. **Independently verify Dodo Live** API key, webhook, product IDs, `FAYFRAMEFIRST`, INR catalogue, webhook URL — then optionally set Production `DODO_PAYMENTS_ENVIRONMENT=live_mode` while **keeping both live checkout flags false**.
3. Grant Dodo API `products:read` (or dashboard confirmation) to clear catalogue BLOCKED.
4. Complete interactive sandbox card payment + webhook proof before claiming payment E2E.
5. Apply Supabase migrations on Production if not already applied.
6. Confirm Vercel Production Branch policy before promoting any deployment to Production domain.
7. Preview browser QA after deploy.

## 16. Final release verdict

- **Ship code to Preview:** YES (after successful push of this commit)
- **Enable live customer payments:** NO
- **Enable AdSense:** NO
- **Promote Production domain:** NO
- **READY FOR PRODUCTION DEPLOYMENT:** **NO** until §15 blockers 1–2 (and Preview QA) clear

---

## Functional audit (code-level, this repo)

| Area | Status |
|------|--------|
| Brand system (logos, favicon, icons, manifest, OG) | Present under `public/brand`, `public/*`, `app/manifest.ts` |
| Homepage / editors | Updated pages + polish reports |
| House Promotions | Admin CRUD APIs, migration, isolation from Dodo checkout (unit PASS) |
| Live Activity | Heartbeat/count APIs, HMAC cookie secret, demo vs live labeling (unit PASS) |
| Promo campaigns | Admin + banner + discount gate blocks FAYFRAMEFIRST on Pro |
| Resend | Server mail helpers + setup docs; full E2E email **NOT RUN** here |
| Google Auth | Existing Supabase OAuth routes/pages retained |
| AdSense | Disabled by default; no blank slot when off; ads.txt route present |

## Minimal code fix in this release pass

- Updated Dodo static QA scripts so Pro `discount_codes` for **verified promo campaigns** are not falsely flagged as FAYFRAMEFIRST leaks (gate still blocks sponsor launch code).
- Documented `PRESENCE_COOKIE_SECRET` in `.env.example`.
