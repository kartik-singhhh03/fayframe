# Fayframe International SEO Plan

**Default language:** English (`en`)  
**Canonical host:** https://fayframe.com  

Do **not** publish locale routes until translations are complete and QA’d.

## Planned URL architecture

| Locale | Prefix | Status |
|---|---|---|
| English | `/` | **Published** |
| Spanish | `/es/` | Planned |
| Brazilian Portuguese | `/pt-br/` | Planned |
| German | `/de/` | Planned |
| French | `/fr/` | Planned |
| Japanese | `/ja/` | Planned |
| Hindi | `/hi/` | Planned |

Code reference: `lib/seo/i18n.ts` (`PLANNED_LOCALES`, `buildHreflangAlternates`).

## Requirements when a locale goes live

1. Distinct URL per language (not cookie-only).  
2. Correct `html lang`.  
3. Localized title, description, nav, CTAs.  
4. Self-referencing canonical.  
5. Reciprocal `hreflang` + `x-default` (English).  
6. Localized dates/currency formatting without inventing prices.  
7. Manual language selector (no IP-only cloaking for Google).  
8. Sitemap entries only for published locales.  
9. No fabricated local offices or support teams.

## Pricing localization

- Display catalogues exist for USD and INR on `/pricing`.  
- Actual charge is resolved at Dodo checkout.  
- SEO copy must not invent additional country prices or change Dodo products.  
- Never publish test-mode product IDs.

## Rollout order (suggested)

1. Spanish or Brazilian Portuguese (high creator-search volume).  
2. German / French.  
3. Japanese / Hindi (higher translation QA cost).

## Anti-patterns

- Country pages that only swap a country name.  
- Auto-translated thin pages.  
- Hreflang pointing at unfinished stubs.  
- Relying solely on IP redirects for language discovery.  
