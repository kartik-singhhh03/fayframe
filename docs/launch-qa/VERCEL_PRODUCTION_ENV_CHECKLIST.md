# Fayframe — Vercel Production environment checklist

**Date:** 4 December 2026
**Canonical domain:** `https://fayframe.com`
**Generated files:** `.env.vercel.production` (secret, gitignored), `.env.vercel.production.example` (safe template)

**Import status:** **NOT READY FOR IMPORT** — core app variables resolved; **5 Dodo Live credentials still missing** (payment gates remain `false`).

---

## How to regenerate / verify

```bash
npm run generate:production-env   # rebuilds .env.vercel.production from .env.local + safe defaults
npm run verify:production-env     # fails if unsafe or incomplete (never prints secrets)
```

---

## Vercel import instructions

### Project → Environment Variables (recommended)

1. Open [Vercel Dashboard](https://vercel.com/dashboard).
2. Select the **Fayframe** project.
3. Go to **Settings → Environment Variables**.
4. Paste / import keys from `.env.vercel.production` (or add manually from the inventory below).
5. For each variable, select scope **Production only** (do not apply Test Mode Dodo keys to Preview unless intentional).
6. Save.
7. **Deployments → … → Redeploy** the Production deployment (env changes require a new build).

### Team shared environment file (alternative)

1. Vercel **Team Settings → Environment Variables** (or Shared Env).
2. Import / create the shared set.
3. **Link the variables to the Fayframe project only** (do not broadcast secrets to unrelated projects).
4. Confirm scope is **Production**.
5. Redeploy Fayframe Production.

Do **not** commit `.env.vercel.production`.
Do **not** paste secrets into chat, tickets, or screenshots.

---

## Complete variable inventory

Legend:

- **Req** = required for Production soft-launch (app + auth + admin + email + cron)
- **Pay** = required before enabling live Dodo checkout
- **Opt** = optional / has code default
- **Pub** = `NEXT_PUBLIC_*` (browser-exposed)
- **Sec** = server secret

| Variable | Req / Pay / Opt | Pub / Sec | Production value | Source | Purpose | Scope |
| --- | --- | --- | --- | --- | --- | --- |
| `APP_BASE_URL` | Req | Sec* | `https://fayframe.com` | Canonical | Absolute URLs (email, SEO, redirects) | Production |
| `NEXT_PUBLIC_SITE_URL` | Req | Pub | `https://fayframe.com` | Canonical | Client absolute URL fallback | Production |
| `NEXT_PUBLIC_APP_URL` | Req | Pub | `https://fayframe.com` | Canonical | Client absolute URL fallback | Production |
| `NEXT_PUBLIC_LOCAL_EDITOR` | Req | Pub | `false` | Fixed | Must never unlock local editor in prod | Production |
| `NEXT_PUBLIC_SUPABASE_URL` | Req | Pub | Resolved from `.env.local` | Verified local project | Supabase API URL | Production |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Req | Pub | Resolved from `.env.local` | Verified local project | Public anon / publishable key | Production |
| `SUPABASE_SERVICE_ROLE_KEY` | Req | Sec | Resolved from `.env.local` | Verified local project | Server entitlements, admin, storage | Production |
| `DATABASE_URL` | Opt | Sec | Resolved from `.env.local` | Verified local project | Migration / ops Postgres URL | Production (optional runtime) |
| `DIRECT_URL` | Opt | Sec | Resolved from `.env.local` | Verified local project | Direct Postgres (migrations) | Production (optional runtime) |
| `DODO_PAYMENTS_ENVIRONMENT` | Req | Sec | `test_mode` | Safety default | Dodo SDK env (`test_mode` \| `live_mode`) | Production |
| `DODO_LIVE_CHECKOUT_ENABLED` | Req | Sec | `false` | Safety gate | Blocks live Pro checkout | Production |
| `DODO_SPONSOR_LIVE_ENABLED` | Req | Sec | `false` | Safety gate | Blocks live sponsor checkout | Production |
| `DODO_PAYMENTS_RETURN_URL` | Req | Sec | `https://fayframe.com/studio?billing=success` | Canonical | Post-checkout return (origin must match app) | Production |
| `DODO_PAYMENTS_API_KEY` | Pay | Sec | **MISSING** | Live Dodo dashboard | Dodo API bearer | Production |
| `DODO_PAYMENTS_WEBHOOK_KEY` | Pay | Sec | **MISSING** | Live Dodo webhook | Webhook signature (`whsec_…`) | Production |
| `DODO_PRODUCT_ID_PRO_MONTHLY` | Pay | Sec | **MISSING** | Live Dodo product | Pro monthly product id | Production |
| `DODO_PRODUCT_ID_PRO_YEARLY` | Pay | Sec | **MISSING** | Live Dodo product | Pro yearly product id | Production |
| `DODO_SPONSOR_PRODUCT_ID` | Pay | Sec | **MISSING** | Live Dodo product | Sponsor product id | Production |
| `DODO_SPONSOR_LAUNCH_DISCOUNT_CODE` | Opt | Sec | From local (`FAYFRAMEFIRST`) | Local / Dodo | Discount code string (must exist in matching Dodo env) | Production |
| `SPONSOR_ADMIN_EMAILS` | Req | Sec | Resolved from `.env.local` | Local allowlist | Admin House Promotions / Live Activity / sponsors | Production |
| `SPONSOR_CONTACT_EMAIL` | Opt | Sec | Resolved from `.env.local` | Local | Public advertise mailto | Production |
| `SPONSOR_STORAGE_BUCKET_PRIVATE` | Req | Sec | `sponsor-logos-private` (or local) | Code default / local | Private logo uploads | Production |
| `SPONSOR_STORAGE_BUCKET_PUBLIC` | Req | Sec | `sponsor-logos-public` (or local) | Code default / local | Public approved logos + house promos | Production |
| `RESEND_API_KEY` | Req | Sec | Resolved from `.env.local` | Local Resend | Transactional email | Production |
| `SPONSOR_MAIL_FROM` | Req | Sec | From local (`mail.fayframe.com`) | Local | From address (domain must be verified in Resend) | Production |
| `RESEND_FROM` | Opt | Sec | *(omit)* | Code fallback only | Alternate From if `SPONSOR_MAIL_FROM` unset | — |
| `CRON_SECRET` | Req | Sec | Generated | Generator | Bearer for `/api/cron/housekeeping` | Production |
| `PRESENCE_COOKIE_SECRET` | Req | Sec | Generated | Generator | HMAC for visitor presence cookie | Production |
| `NEXT_PUBLIC_ADSENSE_ENABLED` | Req | Pub | `false` | Safety | Master AdSense switch | Production |
| `NEXT_PUBLIC_ADSENSE_CLIENT` | Opt | Pub | *(empty)* | Candidate only | `ca-pub-…` after verification | Production |
| `NEXT_PUBLIC_ADSENSE_ACCOUNT` | Opt | Pub | *(empty)* | Optional | Verification meta; defaults to CLIENT | Production |
| `NEXT_PUBLIC_ADSENSE_SLOT` | Opt | Pub | *(empty)* | Not created yet | Homepage Display unit slot | Production |
| `NEXT_PUBLIC_ADSENSE_CMP_READY` | Req | Pub | `false` | Safety | CMP/IAB TCF gate | Production |
| `NEXT_PUBLIC_GA_ENABLED` | Req | Pub | `true` | Fixed | Turns on consent banner + gtag load path | Production |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Req | Pub | `G-DY9S0WD31Q` | GA4 web stream | Fayframe Measurement ID | Production |

\* `APP_BASE_URL` is server-preferred and not a browser bundle secret, but keep it consistent with public site URLs.

### Not set in Vercel (by design)

| Item | Reason |
| --- | --- |
| Google OAuth client id/secret | Configured in **Supabase Auth → Providers → Google**, not Next.js env |
| `NEXT_PUBLIC_PRESENCE_DEMO` | Dev-only; must not exist in Production |
| `FAYFRAME_DB_PASSWORD` / `FAYFRAME_SUPABASE_*` | Local bootstrap helpers only (`scripts/write-local-env.mjs`) |
| `PLAYWRIGHT_*` / `CI` | QA tooling only |
| `DODO_SPONSOR_WEBHOOK_KEY` | Referenced only in `.env.example` comments; app uses `DODO_PAYMENTS_WEBHOOK_KEY` |
| Auto Ads / invented AdSense IDs | Forbidden |

---

## AdSense candidate (not enabled)

Screenshot publisher: **`pub-6259654696243368`**
Client form if verified: **`ca-pub-6259654696243368`**

| Action | Status |
| --- | --- |
| Populate `NEXT_PUBLIC_ADSENSE_CLIENT` | **NOT DONE** — left empty until account/site verification confirms the id |
| Create Display ad unit → `NEXT_PUBLIC_ADSENSE_SLOT` | **MISSING** |
| `NEXT_PUBLIC_ADSENSE_ENABLED` | **false** |
| `NEXT_PUBLIC_ADSENSE_CMP_READY` | **false** |
| Zero-gap homepage when disabled | Preserved by `AdSenseSlot` returning `null` |

---

## Dodo Live Mode — required inputs before READY

Do **not** copy Test Mode API keys or test product IDs into these slots.

1. Live `DODO_PAYMENTS_API_KEY`
2. Live `DODO_PAYMENTS_WEBHOOK_KEY` (and Production webhook URL `https://fayframe.com/api/billing/webhook` + sponsor webhook path as configured)
3. Live `DODO_PRODUCT_ID_PRO_MONTHLY`
4. Live `DODO_PRODUCT_ID_PRO_YEARLY`
5. Live `DODO_SPONSOR_PRODUCT_ID`
6. Confirm discount code exists in Live (or clear / replace `DODO_SPONSOR_LAUNCH_DISCOUNT_CODE`)
7. Only then consider `DODO_PAYMENTS_ENVIRONMENT=live_mode` and gates — **still keep gates false until explicit clearance**

Local `.env.local` currently has **Test Mode** Dodo credentials. Generator **did not copy** them into `.env.vercel.production`.

---

## Resend

- From address uses **`mail.fayframe.com`** (from local config).
- Treat domain as configured in local/dev; **re-confirm domain verification in Resend** for Production sending before relying on sponsor emails.
- Do not invent a different From domain.

---

## Counts (this generation)

| Metric | Count |
| --- | --- |
| Keys in `.env.vercel.production` | 32 |
| Required core resolved | 20 / 20 |
| Production values resolved (non-placeholder, non-empty) | 27 |
| Secrets / payment IDs still missing | **5** (all Dodo Live) |
| AdSense client populated | 0 (candidate documented only) |
| Payment gates false | Yes |
| AdSense disabled | Yes |
| **READY FOR IMPORT** | **No** |

---

## Verification run

| Check | Result |
| --- | --- |
| `npm run verify:production-env` | **FAIL** (expected) — Dodo Live placeholders |
| Duplicate keys | None |
| Localhost URLs | None |
| `NEXT_PUBLIC_*` secret exposure | None detected |
| Live checkout gates | `false` / `false` |
| AdSense enabled | `false` |

Typecheck / lint / unit tests / production build: run with this change set (see agent summary).

---

## Remaining blockers

1. Obtain **Dodo Live Mode** API key, webhook secret, and product IDs — replace `__MISSING_LIVE_*__` placeholders.
2. Confirm Resend domain verification for `mail.fayframe.com` in the Production Resend account.
3. Confirm Supabase Auth Google redirect URLs include `https://fayframe.com/**` (Supabase dashboard, not env).
4. AdSense: verify publisher id, create Display unit, CMP — keep disabled until then.
5. After filling Dodo Live values (gates still false), re-run `npm run verify:production-env` until PASS.
6. Import to Vercel **Production only**, then redeploy — do not enable live checkout in this step.
