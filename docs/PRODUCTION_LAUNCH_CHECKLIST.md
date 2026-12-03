# Production Launch Checklist — Fayframe Text Behind MVP

**Product:** Text Behind Image only  
**Branch:** `fayframe/text-behind-mvp`  
**Rule:** Do not mark launch-ready solely because `npm run build` passes.

---

## Go / No-Go (licensing)

### Facts

1. The repository is licensed under **AGPL-3.0** (`LICENSE`).
2. Subject cutout uses **`@imgly/background-removal`**, which carries **AGPL-3.0** obligations.
3. `docs/LICENSING_STATUS.md` states the product is **not cleared** for proprietary closed-source commercial distribution without a compliance or licensing path.

### Lawful launch options (pick one)

| Option | Description | Proprietary closed source? |
|--------|-------------|----------------------------|
| **A. AGPL SaaS** | Operate as AGPL network service; publish corresponding source; honour AGPL for modifications | No — remains AGPL |
| **B. Commercial IMG.LY / alternative** | Obtain a commercial licence for segmentation (or replace with a permissively licensed pipeline) + resolve app licence | Only after counsel confirms |
| **C. Delay public paid launch** | Keep staging / private beta until A or B is chosen | N/A |

### Marketing

- Do **not** claim proprietary commercial clearance.
- Do **not** remove copyright / licence notices.
- Do **not** imply IMG.LY model weights are owned by Fayframe.

| Decision | Owner | Date | Notes |
|----------|-------|------|-------|
| Chosen option (A / B / C) | ☐ | | |
| Counsel review (if charging money) | ☐ | | |

**Hard No-Go:** Public paid launch marketed as proprietary closed-source software **without** completing A or B.

---

## Product scope gate

| # | Check | Done |
|---|-------|------|
| 1 | Homepage sells Text Behind only | ☐ |
| 2 | Studio defaults to Text Behind | ☐ |
| 3 | Pop-Out / Poster not offered in UI (`FEATURES` off) | ☐ |
| 4 | No AI image generation / frames / experimental effects exposed | ☐ |
| 5 | Eight style presets load editable layers | ☐ |
| 6 | Zoom / pan / crop / reset / before-after work | ☐ |
| 7 | Export PNG / JPEG / WebP at social + original sizes | ☐ |

---

## Engineering gate

| # | Check | Done |
|---|-------|------|
| 1 | `npm run lint` clean (or accepted waivers listed) | ☐ |
| 2 | `npx tsc --noEmit` clean | ☐ |
| 3 | `npm run build` succeeds | ☐ |
| 4 | Smoke: upload → segment → preset → edit → download | ☐ |
| 5 | Mobile smoke: upload, controls, export, no horizontal scroll | ☐ |
| 6 | Regression: cutout still aligns with original after crop/zoom | ☐ |

---

## Auth — Google OAuth

| # | Check | Done |
|---|-------|------|
| 1 | Supabase Google provider configured for production project | ☐ |
| 2 | Redirect URLs match production site URL | ☐ |
| 3 | Sign-in from studio guest CTA works | ☐ |
| 4 | Profile loads after first Google login | ☐ |
| 5 | Sign-out works | ☐ |

---

## Billing — Dodo (sandbox first)

**Do not use production payment credentials for QA.**

| # | Check | Done |
|---|-------|------|
| 1 | `DODO_PAYMENTS_ENVIRONMENT=test_mode` | ☐ |
| 2 | Full pass of `docs/DODO_SANDBOX_TEST_CHECKLIST.md` | ☐ |
| 3 | Checkout creates hosted session | ☐ |
| 4 | Webhooks update `profiles.paid` / subscription fields | ☐ |
| 5 | Customer portal ownership checks pass | ☐ |
| 6 | Entitlement reflected in studio limits | ☐ |
| 7 | Only after sandbox green: promote live keys in host secrets (not git) | ☐ |

---

## Advertising — AdSense

| # | Check | Done |
|---|-------|------|
| 1 | Only AdSense publisher script + intended slots (landing / pricing) | ☐ |
| 2 | No leftover unrelated ad networks | ☐ (audit: AdSense + Vercel Analytics/Speed Insights only) |
| 3 | Ads not blocking studio canvas / export | ☐ |
| 4 | Cookie / advertising disclosure if required in target markets | ☐ |

---

## Legal / trust pages

| # | Check | Done |
|---|-------|------|
| 1 | Privacy policy published and linked in footer / header | ☐ |
| 2 | Terms of use published and linked | ☐ |
| 3 | Contact / support email or form reachable | ☐ |
| 4 | Cookie / advertising disclosure where required | ☐ |
| 5 | Account / data deletion path documented or implemented | ☐ |
| 6 | Licence / open-source notice accurate (AGPL + IMG.LY) | ☐ |

---

## Visual QA package

| # | Artifact | Done |
|---|----------|------|
| 1 | Homepage screenshots | ☐ |
| 2 | Editor screenshots | ☐ |
| 3 | Exported sample designs (multi size/format) | ☐ |
| 4 | Mobile screenshots | ☐ |
| 5 | Before/after examples (7 image categories as able) | ☐ |

Reference: `docs/TEXT_BEHIND_FINAL_QA.md`.

---

## Environment / ops

| # | Check | Done |
|---|-------|------|
| 1 | Production env vars set in host (Supabase, Dodo, site URL, AdSense) | ☐ |
| 2 | `.env*` with secrets not committed | ☐ |
| 3 | `NEXT_PUBLIC_SITE_URL` correct | ☐ |
| 4 | Error monitoring / analytics acceptable for privacy policy | ☐ |
| 5 | Rollback plan documented | ☐ |

---

## Final sign-off

| Role | Name | Go / No-Go | Date |
|------|------|------------|------|
| Product | | | |
| Engineering | | | |
| Legal / licensing | | | |
| Billing | | | |

**Launch-ready only if:** Product + Engineering + Licensing gates are Go, sandbox billing is green (or payments disabled), and required legal pages exist for the launch region.
