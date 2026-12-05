# Fayframe Search Engine Submission Checklist

Manual actions that require Google / Bing account access.  
**Code deploy does not submit sitemaps or complete verification by itself.**

Verification file details: `docs/seo/FAYFRAME_VERIFICATION_FILE_REPORT.md`

## Google Search Console

URL: https://search.google.com/search-console  
Property in screenshots: URL-prefix `https://fayframe.com/`

1. [ ] Deploy commit containing `public/googled369f7a9a1c3dda9.html`.  
2. [ ] Confirm https://fayframe.com/googled369f7a9a1c3dda9.html → HTTP 200, exact body.  
3. [ ] Click **Verify** on the HTML-file ownership flow.  
4. [ ] Confirm property is `https://fayframe.com/` (not `snaptext-xi.vercel.app` alone).  
5. [ ] Submit sitemap: `https://fayframe.com/sitemap.xml`.  
6. [ ] URL Inspection — homepage.  
7. [ ] URL Inspection — `/text-behind-image`.  
8. [ ] URL Inspection — `/remove-background`.  
9. [ ] URL Inspection — `/transparent-background` (after deploy).  
10. [ ] Request indexing for new/updated URLs as needed.  
11. [ ] Review **Page indexing** for exclusions (noindex, robots).  
12. [ ] Review **Crawl stats**.  
13. [ ] Review **Core Web Vitals** (lab + field when available).  
14. [ ] Monitor manual actions / security issues.  
15. [ ] Monitor Performance (queries, countries).  
16. [ ] Review any AI/Search performance reports Google surfaces (names change).  

## Bing Webmaster Tools

URL: https://www.bing.com/webmasters

**Important:** Register and verify **`https://fayframe.com/`**. Do not treat the existing SnapText Vercel property as Fayframe coverage.

1. [ ] Deploy commit containing `public/BingSiteAuth.xml`.  
2. [ ] Confirm https://fayframe.com/BingSiteAuth.xml → HTTP 200 XML.  
3. [ ] Add site `https://fayframe.com/` if missing.  
4. [ ] Retry XML verification (`BingSiteAuth.xml`).  
5. [ ] Or import from Search Console after Google verify succeeds.  
6. [ ] Submit `https://fayframe.com/sitemap.xml`.  
7. [ ] Review crawl / index / AI Performance reports.  
8. [ ] Optional: configure **IndexNow** (below).  

## IndexNow (optional)

| Item | Notes |
|---|---|
| Benefit | Faster notification of URL changes to supporting engines (e.g. Bing) |
| Guarantee | **None** — discovery ≠ indexing |
| Key | Official IndexNow API key; public key verification file |
| Safety | Rate-limit; submit only canonical public URLs; never user-generated URLs |
| Secrets | Store key in deployment env; do not commit |

**Status:** Not implemented in code yet — enable only with owner approval and a keyed env var.

## Validators (after deploy)

1. [ ] https://fayframe.com/robots.txt  
2. [ ] https://fayframe.com/sitemap.xml  
3. [ ] https://fayframe.com/llms.txt  
4. [ ] https://fayframe.com/googled369f7a9a1c3dda9.html  
5. [ ] https://fayframe.com/BingSiteAuth.xml  
6. [ ] Google Rich Results Test on homepage + tool landings  
7. [ ] Schema Markup Validator on Organization / FAQ pages  
8. [ ] PageSpeed Insights mobile + desktop (compare to Dec 5 baseline)

### Rich Results note (homepage, Dec 5 evidence)

Production crawl reported **“No items detected.”** That does **not** mean the site failed indexing. Organization / WebSite JSON-LD often do not appear as Rich Results “items.” FAQPage / SoftwareApplication markup in this change set should be re-tested **after deploy**. Absence of rich-result chips ≠ crawl failure.

## Do not claim

- That indexing completed without Search Console / Bing confirmation.  
- That AI Overviews / ChatGPT / Perplexity cite Fayframe without evidence.  
- That verification succeeded before the owner clicks Verify on production.
