# Fayframe Search Engine Verification File Report

**Date:** 2026-12-05  
**Property:** `https://fayframe.com/` (URL-prefix)  
**Status:** Files implemented in repo — **owner must complete dashboard Verify after deploy**

---

## Google Search Console (HTML file)

| Item | Value |
|---|---|
| Method | HTML file upload (URL-prefix property) |
| File | `public/googled369f7a9a1c3dda9.html` |
| Production URL | https://fayframe.com/googled369f7a9a1c3dda9.html |
| Body (exact) | `google-site-verification: googled369f7a9a1c3dda9.html` |
| Local check | PASS — file present, body exact, no extra HTML wrapper |
| Production HTTP | **NOT TESTED** until deploy |
| Dashboard verify | **BLOCKED** on owner action after deploy |

### Manual steps (owner)

1. Deploy this commit to production (`fayframe.com`).
2. Open https://fayframe.com/googled369f7a9a1c3dda9.html — expect HTTP 200 and exact body.
3. In Search Console → property `https://fayframe.com/` → Verify ownership → Verify.
4. Keep the file permanently (do not delete after success).

**Not DNS Domain verification.** This is the HTML file method for a URL-prefix property.

**Do not** verify only `snaptext-xi.vercel.app` and assume Fayframe is covered.

---

## Bing Webmaster Tools (XML file)

| Item | Value |
|---|---|
| Method | `BingSiteAuth.xml` |
| File | `public/BingSiteAuth.xml` |
| Production URL | https://fayframe.com/BingSiteAuth.xml |
| Token | `6562A34F64DEC3955E97FC92DE7EC56A` (unchanged from Bing download) |
| Local check | PASS — XML structure preserved |
| Production HTTP | **NOT TESTED** until deploy |
| Dashboard verify | **BLOCKED** — Bing previously failed because the file was not on production |

### Manual steps (owner)

1. Deploy this commit.
2. Confirm https://fayframe.com/BingSiteAuth.xml returns HTTP 200 with the XML body.
3. In Bing Webmaster Tools, add/verify **`https://fayframe.com/`** (not the Vercel preview hostname).
4. Click **Try Again** on XML verification.
5. Keep `BingSiteAuth.xml` permanently after success.
6. Submit `https://fayframe.com/sitemap.xml`.

---

## Middleware / rewrite safety

| Check | Result |
|---|---|
| `middleware.ts` / `middleware.js` | Absent — PASS |
| Auth gate on verification paths | None — PASS |
| next.config rewrite of verification files | None — PASS |

---

## Honesty

Verification file deployment ≠ indexing.  
Passing Verify ≠ rankings or AI citations.
