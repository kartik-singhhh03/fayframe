# Fayframe

**Create stunning images. Remove backgrounds. Bring your ideas to life.**

Fayframe is a free creative studio for marketers, creators, and small brands — with a clear Pro upgrade path when you need more power.

| Tool | What you get | Price |
| --- | --- | --- |
| **Text Behind Image** | Subject-aware typography that sits *behind* your photo | Free core · Pro styles & HD/PDF |
| **Remove Background** | Transparent PNG/WebP cutouts, on-device in the browser | Free core · Pro exports |
| **Fayframe Pro** | Advanced masks, premium presets, HD & PDF | From **$2.99/mo** or **₹149/mo** |
| **Sponsorship** | 12 homepage brand frames for advertisers | Separate Dodo product (never grants Pro) |

---

## Why Fayframe

- **On-device cutouts** — subject separation runs in the browser with IMG.LY. Your photo is not sent to a paid cloud segmentation API for the core cutout step.
- **True depth typography** — the subject mask layers over editable type, not a flat sticker effect.
- **Mobile-first editors** — comfortable touch targets and phone-friendly workflows.
- **Honest pricing** — basic tools stay free; Pro is a Dodo subscription with server-side catalogue prices.
- **Sponsor marketplace** — brands can fund free tools with numbered homepage frames, reviewed by admins.

---

## Quick start

```bash
npm install
cp .env.example .env.local   # fill placeholders — never commit secrets
npm run dev
```

| Route | Purpose |
| --- | --- |
| `/` | Marketing homepage |
| `/studio` | Text Behind Image editor |
| `/remove-background` | Background remover |
| `/pricing` | Free vs Pro · Dodo checkout |
| `/advertise` | Sponsorship application |

Set `NEXT_PUBLIC_LOCAL_EDITOR=true` only for local Pro unlock during development.

---

## Product map

### Free forever (core)
- Text Behind Image editor (guest-friendly)
- Remove Background with transparent preview
- Basic PNG / JPEG / WebP export
- Core fonts & free presets

### Fayframe Pro (subscription)
Prices resolve from `lib/billing/plans.ts` (USD / India INR catalogues):

- Advanced mask refinement
- Premium typography presets & effects
- PDF + HD export entitlements
- Customer portal via **Dodo Payments only**

Live checkout stays gated until clearance (`DODO_LIVE_CHECKOUT_ENABLED=false`).

### Sponsorship (separate product)
- 12 inventory slots on the homepage
- Manual review, refunds, click tracking
- **Never** grants `profiles.paid` / Pro

---

## Stack

- Next.js App Router · React 18 · TypeScript · Tailwind
- Supabase Auth (Google OAuth) · Postgres · Storage
- Dodo Payments · Standard Webhooks
- `@imgly/background-removal` (browser) · Vercel Analytics

> **Runtime note:** This release ships on **Next.js 14.2.8**. Official Active LTS is Next.js 16; 15.x is Maintenance LTS. Upgrade is tracked as a release blocker in `docs/FINAL_PRODUCTION_READINESS.md` — do not treat 14 as indefinitely supported.

---

## Scripts

```bash
npm run typecheck
npm run lint
npm run test
npm run build
npm run test:e2e   # Playwright
```

Apply SQL migrations (uses `DATABASE_URL` from `.env.local`):

```bash
node scripts/apply-migrations.mjs
```

---

## Deploy on Vercel

1. Import the GitHub repo → Framework: **Next.js** (native detection).
2. Set Node **20.x** (see `.nvmrc` / `package.json` engines).
3. Configure environment variables from `.env.example` for Preview vs Production.
4. Keep **Preview on Dodo sandbox** and live gates **false**.
5. Deploy **Preview** first; production only after checklist sign-off.

Guides:

- [`docs/VERCEL_ENVIRONMENT_SETUP.md`](docs/VERCEL_ENVIRONMENT_SETUP.md)
- [`docs/VERCEL_PRODUCTION_CHECKLIST.md`](docs/VERCEL_PRODUCTION_CHECKLIST.md)
- [`docs/FINAL_PRODUCTION_READINESS.md`](docs/FINAL_PRODUCTION_READINESS.md)

---

## Licensing

IMG.LY background-removal and related assets remain under their upstream licenses. See `docs/LICENSING_STATUS.md` and `public/demos/LICENSE.txt`. Do not claim proprietary clearance you do not have.

---

## Support

- Product: [fayframe.com](https://fayframe.com) (when live)
- Issues: GitHub Issues on this repository
- Advertise: `/advertise`

Built for creators who want calm tools — and for brands who want to sponsor them.
