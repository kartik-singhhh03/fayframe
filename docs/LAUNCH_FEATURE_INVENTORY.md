# Launch feature inventory

Source of truth for implemented Fayframe features as of 2026-12-04 audit.  
Does **not** invent unimplemented functionality.

| Feature | Route(s) | Components / APIs | DB | Free / Pro | Mobile | Existing tests | Missing tests | How tested |
|---------|----------|-------------------|-----|------------|--------|----------------|---------------|------------|
| Marketing homepage | `/` | `app/page.tsx`, demos, `SponsorGridClient` | slots API | Free | Yes | Playwright homepage smoke | Full visual matrix | Browser + visual |
| Text Behind landing | `/text-behind-image` | SEO page → studio CTA | — | Free | Yes | seo-smoke | Content QA | Static SEO |
| Remove BG landing + tool | `/remove-background` | `components/remove-bg/*` | — | Free (+ Pro refine) | Yes | REMOVE_BACKGROUND_QA docs | Full upload matrix | Manual / partial |
| Text Behind studio | `/studio` | scene editor, mask, export | IndexedDB local | Free core / Pro extras | Yes | mask-refinement script | Upload/export parity E2E | Unit + manual |
| How-to guides | `/how-to-*` | static pages | — | Free | Yes | seo-smoke | — | Static |
| Pricing / Pro checkout | `/pricing`, `/api/billing/*` | Dodo Pro products | profiles | Paid | Yes | smoke-billing | Sandbox checkout | Unit; sandbox BLOCKED |
| Account / portal | `/account` | Dodo portal | auth users | Auth | Yes | — | IDOR suite | NOT TESTED live |
| Sponsorship marketplace | `/advertise`, `/api/sponsors/*` | apply, logo, checkout, slots | sponsor_* | Paid sponsor (≠ Pro) | Yes | test-sponsorship, Playwright advertise | Sandbox pay | Unit + UI smoke |
| Guest sponsor status | `/advertise/status`, `/api/sponsors/guest*` | hashed token + cookie | access_token_hash | Guest | Yes | token unit tests | Live email link | Unit |
| Admin moderation | `/admin/sponsors` | approve/reject/pause | audit log | Admin allowlist | Desktop | — | Sandbox approve | BLOCKED (env) |
| Sponsor click redirect | `/go/sponsor/[id]` | click stats | daily_stats | Public active only | Yes | — | Click increment E2E | BLOCKED |
| Legal / about / contact | `/privacy` `/terms` `/about` `/contact` | static | — | Free | Yes | seo-smoke | — | Static |
| Robots / sitemap | `/robots.txt` `/sitemap.xml` | `lib/seo/site.ts` | — | — | — | seo-smoke | Search Console | Automated smoke |
| Analytics | layout Vercel Analytics | — | — | — | — | — | Event schema | NOT TESTED |
| AdSense slot | homepage | `AdSenseSlot` | — | — | — | — | Consent | NOT TESTED |

## Explicit non-features

- Stripe checkout (removed from disk; empty legacy dirs only).
- Live Dodo charges (`DODO_LIVE_CHECKOUT_ENABLED=false`).
- Guaranteed sponsor impressions/conversions.
