# Fayframe — Google AdSense setup

**Date:** 4 December 2026
**Domain:** https://fayframe.com
**Default:** advertising **disabled** (`NEXT_PUBLIC_ADSENSE_ENABLED=false`)

This document describes the production-safe AdSense integration.
**Do not claim live ad serving until Google has approved the site and a real filled ad request has been observed.**

---

## 1. Site verification

Verification is independent of ad serving.

1. In AdSense, copy the site verification meta value (`ca-pub-…`).
2. Set in Vercel (Production):
   - `NEXT_PUBLIC_ADSENSE_ACCOUNT=ca-pub-…`
     or omit and set `NEXT_PUBLIC_ADSENSE_CLIENT` (meta falls back to CLIENT).
3. Deploy. Confirm in page source:
   - `<meta name="google-adsense-account" content="ca-pub-…">`
4. Keep `NEXT_PUBLIC_ADSENSE_ENABLED=false` until approval + unit + CMP are ready.

Verification meta does **not** load `adsbygoogle.js` and does **not** reserve homepage space.

---

## 2. Account approval

- Submit **fayframe.com** in AdSense.
- Wait for Google approval before enabling ads.
- Do not click your own ads. Do not generate artificial impressions during QA.

---

## 3. Publisher ID

| Item | Env | Notes |
| --- | --- | --- |
| Publisher / client | `NEXT_PUBLIC_ADSENSE_CLIENT` | Format `ca-pub-` + digits. No placeholders. |
| Verification account | `NEXT_PUBLIC_ADSENSE_ACCOUNT` | Optional; defaults to CLIENT. |

Invalid or placeholder values disable rendering gracefully.

---

## 4. Ad unit ID

1. Create a **Display** ad unit in AdSense (responsive).
2. Copy the **slot** (numeric) into `NEXT_PUBLIC_ADSENSE_SLOT`.
3. Only the homepage placement uses this slot (between “Ready when you are.” and the FAYFRAME brand signature).
4. Auto Ads: **do not enable** site-wide Auto Ads for this integration.

---

## 5. Vercel environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_ADSENSE_ENABLED` | `false` | Master switch |
| `NEXT_PUBLIC_ADSENSE_CLIENT` | empty | Publisher id |
| `NEXT_PUBLIC_ADSENSE_ACCOUNT` | empty | Verification meta (optional) |
| `NEXT_PUBLIC_ADSENSE_SLOT` | empty | Homepage Display unit |
| `NEXT_PUBLIC_ADSENSE_CMP_READY` | `false` | Set `true` only after Google-certified CMP (IAB TCF) is live |

**Serving requires all of:** ENABLED=true, valid CLIENT, valid SLOT, CMP_READY=true.

Assign the same keys to Preview only if you intentionally test ads there; Production remains the approval target.

---

## 6. ads.txt

- Served by `app/ads.txt/route.ts` → `https://fayframe.com/ads.txt`
- When CLIENT is set:
  `google.com, pub-XXXXXXXX, DIRECT, f08c47fec0942fa0`
- When CLIENT is unset: comment-only file (no fabricated seller line)
- Do **not** commit a static `public/ads.txt` with a guessed publisher id

After setting CLIENT, verify: `curl -s https://fayframe.com/ads.txt`

---

## 7. Homepage placement

- Component: `components/ads/adsense-slot.tsx`
- Location: `app/page.tsx` after “Ready when you are.” CTA, before `<BrandSignature />`
- Other routes (pricing, tool SEO pages, studio, account): **no** AdSenseSlot
- Script: `components/ads/adsense-script.tsx` loads once (`id="fayframe-adsense"`) only when `canServeAds`

### Zero-gap before approval

When serving is disallowed, the slot returns `null`:

- No `<ins>`
- No empty wrapper
- No skeleton / placeholder / min-height band

Brand-signature spacing remains as previously fixed.

---

## 8. Enable / disable procedure

### Keep disabled (default)

```
NEXT_PUBLIC_ADSENSE_ENABLED=false
NEXT_PUBLIC_ADSENSE_CMP_READY=false
```

Optional: set CLIENT (and ACCOUNT) for verification + ads.txt only.

### Enable after approval (checklist)

1. Google approved fayframe.com
2. Real Display unit exists → set `NEXT_PUBLIC_ADSENSE_SLOT`
3. Set `NEXT_PUBLIC_ADSENSE_CLIENT` to the real publisher id
4. Integrate a **Google-certified CMP** supporting IAB TCF for EEA/UK/CH
5. Set `NEXT_PUBLIC_ADSENSE_CMP_READY=true`
6. Set `NEXT_PUBLIC_ADSENSE_ENABLED=true`
7. Redeploy Production
8. Confirm a filled or unfilled response in DevTools (do not click ads)

### Disable quickly

Set `NEXT_PUBLIC_ADSENSE_ENABLED=false` (or `CMP_READY=false`) and redeploy.

---

## 9. Blank / unfilled ad handling

CSS (`app/globals.css`):

```css
ins.adsbygoogle[data-ad-status="unfilled"] {
  display: none !important;
}
.ff-adsense-slot:has(ins.adsbygoogle[data-ad-status="unfilled"]) {
  display: none;
  margin: 0;
  padding: 0;
  min-height: 0;
}
```

The `<ins>` is not pre-hidden before Google has a chance to fill. Unfilled inventory collapses after `data-ad-status="unfilled"`.

---

## 10. Privacy / consent

- Privacy policy updated: ads homepage-only; CMP required for EEA/UK/CH personalized ads.
- This privacy policy alone is **not** consent.
- Until CMP_READY, Fayframe does not load AdSense or request ads.
- Remaining work: choose and integrate a Google-certified CMP (e.g. Funding Choices / other TCF CMP), wire consent signals, then set CMP_READY.

---

## 11. Architecture summary

| Piece | Path |
| --- | --- |
| Config | `lib/ads/adsense-config.mjs` (+ `.ts` types) |
| Script | `components/ads/adsense-script.tsx` |
| Slot | `components/ads/adsense-slot.tsx` |
| ads.txt | `app/ads.txt/route.ts` |
| Meta | `app/layout.tsx` → `google-adsense-account` |
| Tests | `scripts/test-adsense-config.mjs` |

---

## 12. Test results (local)

Run: `node scripts/test-adsense-config.mjs` (also part of `npm test`).

| # | Case | Result |
| --- | --- | --- |
| 1 | Disabled, no IDs | PASS (`canServeAds=false`) |
| 2 | Disabled, IDs present | PASS (verify ok, serve false) |
| 3 | Enabled, missing slot | PASS |
| 4 | Enabled, missing client | PASS |
| 5 | Enabled + valid + CMP | PASS |
| — | Enabled + valid, CMP false | PASS (gated) |
| 6 | Homepage-only placement | PASS |
| 7 | No slots on pricing/tools/studio/account | PASS |
| 8 | Script gated / single id | PASS |
| 9 | No duplicate push guard | PASS (`adsInitialized`) |
| 10 | No hardcoded publisher fallback | PASS |
| 11 | Unfilled CSS present | PASS |
| 12 | ads.txt no fabrication | PASS |
| 13 | Verification meta independent | PASS |
| 14 | Privacy CMP/TCF language | PASS |

**Live ad fill on production:** NOT TESTED / not claimed (ENABLED remains false; no approved filled request observed in this pass).

### Local verification (4 Dec 2026)

| Check | Result |
| --- | --- |
| `node scripts/test-adsense-config.mjs` | **PASS** |
| `npm test` (includes AdSense suite) | **PASS** |
| `npx tsc --noEmit` | **PASS** |
| `next lint` (app/components/lib) | **PASS** (pre-existing unrelated warnings only) |
| `npm run build` | **PASS** |
| `GET /ads.txt` (local) | **PASS** — 200, comment-only (no fabricated publisher) |
| Homepage CDP: `ins.adsbygoogle` count | **PASS** — `0` |
| Homepage CDP: googlesyndication scripts | **PASS** — none |
| Homepage CDP: Ready→brand-signature gap | **PASS** — `0px` |
| `google-adsense-account` meta (no CLIENT set) | **PASS** — absent (correct) |

**Remaining blockers before live serving**

1. Google AdSense approval for fayframe.com
2. Real `NEXT_PUBLIC_ADSENSE_CLIENT` + Display `NEXT_PUBLIC_ADSENSE_SLOT` in Vercel Production
3. Google-certified CMP (IAB TCF) for EEA/UK/CH → then `NEXT_PUBLIC_ADSENSE_CMP_READY=true`
4. Set `NEXT_PUBLIC_ADSENSE_ENABLED=true` and redeploy
5. Observe a real ad request (filled or unfilled) without clicking ads
