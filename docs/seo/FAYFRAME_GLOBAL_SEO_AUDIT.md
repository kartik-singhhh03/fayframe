# Fayframe Global SEO Audit

**Site:** https://fayframe.com  
**Audit date:** 2026-12-05  
**Stack:** Next.js App Router, Vercel  

No ranking or AI-citation guarantees. Findings distinguish code vs production verification.

---

## 0. Route inventory

### A. Public, indexable marketing / legal

| Route | Role |
|---|---|
| `/` | Homepage |
| `/text-behind-image` | TBI product landing |
| `/remove-background` | Remover landing + tool |
| `/transparent-background` | Transparent PNG explainer (new) |
| `/pricing` | Plans |
| `/about`, `/contact` | Trust |
| `/privacy`, `/terms` | Legal |
| `/how-to-use-text-behind-image` | Guide |
| `/how-to-remove-background` | Guide |
| `/advertise`, `/advertise/terms`, `/advertise/refund-policy` | Sponsorship |

### B. Public tool landing / editor

| Route | Index |
|---|---|
| `/remove-background` | Indexable (substantial marketing + tool) |
| `/studio` | **noindex, follow** |
| `/app` | noindex (legacy alias) |

### C–G. Non-indexable / system

| Category | Examples |
|---|---|
| Auth / account | `/account`, `/account/sponsorships` |
| Admin | `/admin/*` |
| API | `/api/*` |
| Payments deep-links | `/advertise/pay`, `/advertise/status` |
| Redirect hops | `/go/sponsor/[id]` |

---

## 1. Issues found (pre-fix)

| Issue | Severity | Status |
|---|---|---|
| Pricing page was client-only without metadata | High | Fixed via `app/pricing/layout.tsx` |
| Advertise pay/status risk of indexing | High | Pay layout noindex; robots disallow |
| Organization JSON-LD missing logo | Medium | Fixed |
| Homepage lacked page-level canonical/OG + FAQ JSON-LD | Medium | Fixed |
| Studio `follow: false` blocked link equity | Low | Changed to `follow: true` |
| robots AI search vs training undifferentiated | Medium | Explicit OAI/Claude search allow; GPTBot/ClaudeBot deny |
| Missing transparent-PNG intent page | Medium | Added `/transparent-background` |
| Contact copy referenced “before launch” | Low | Cleaned |
| Advertise terms/refund thin metadata | Medium | Canonical + OG via builder |
| No formal international architecture | Medium | Planned locales documented; none published empty |
| llms.txt thin | Low | Expanded + `llms-full.txt` |

---

## 2. What already worked

- `metadataBase`, root title template, OG image  
- `app/robots.ts` + `app/sitemap.ts` from `PUBLIC_ROUTES`  
- Tool landings with FAQ + SoftwareApplication JSON-LD  
- How-to articles with direct answers  
- Studio/account noindex  
- Canonical host helper via `getAppBaseUrl()` / `getSiteUrl()`  

---

## 3. Technical SEO checklist

| Item | Code | Prod verify |
|---|---|---|
| HTTPS / fayframe.com host | Prefer production base URL | Manual |
| Unique titles/descriptions | PUBLIC_ROUTES + builders | View-source |
| Canonicals | `alternates.canonical` | Rich results / inspect |
| robots.txt | `app/robots.ts` | GET after deploy |
| sitemap.xml | `app/sitemap.ts` | GET after deploy |
| JSON-LD Organization/WebSite/FAQ/SoftwareApplication | Helpers | Schema validators |
| No /studio in sitemap | Enforced | Confirm |
| Core Web Vitals | Ongoing | CrUX / PSI |

---

## 4. Content quality notes

- Guides exist and are people-first; expand with screenshots over time.  
- Do not mass-publish thin locale pages.  
- Do not invent testimonials, user counts, or awards.  

---

## 5. Related docs

- `FAYFRAME_AI_CRAWLER_POLICY.md`  
- `FAYFRAME_INTERNATIONAL_SEO_PLAN.md`  
- `FAYFRAME_GLOBAL_CONTENT_STRATEGY.md`  
- `FAYFRAME_SEARCH_ENGINE_SUBMISSION_CHECKLIST.md`  
- `FAYFRAME_SEO_IMPLEMENTATION_REPORT.md`  
