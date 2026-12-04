# SEO implementation report

## Implemented

- `metadataBase` + root title template (`app/layout.tsx`)
- Public pages with unique titles, descriptions, canonicals:
  `/`, `/text-behind-image`, `/remove-background`, `/pricing`, `/about`,
  `/contact`, `/privacy`, `/terms`, `/how-to-use-text-behind-image`,
  `/how-to-remove-background`
- `app/robots.ts` — allows public routes; disallows `/studio`, `/account`, `/api/`, etc.
- `app/sitemap.ts` — `PUBLIC_ROUTES` with fixed `updated` timestamps (not “now”)
- JSON-LD: Organization, WebSite, SoftwareApplication, FAQPage, Article (visible FAQs only)
- Studio/account layouts: `robots: noindex`
- `public/llms.txt` optional agent directory
- Smoke: `scripts/seo-smoke.mjs`

## Not claimed

- Rich-result guarantees
- Fake reviews / ratings / awards
- Programmatic keyword farms

## Verify after deploy

1. `GET /robots.txt` and `/sitemap.xml`
2. View-source homepage / tool landings for title + JSON-LD
3. Confirm `/studio` not in sitemap
4. Lighthouse on `/`, `/text-behind-image`, `/remove-background`
