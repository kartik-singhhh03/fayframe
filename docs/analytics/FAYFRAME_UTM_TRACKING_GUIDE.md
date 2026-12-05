# Fayframe UTM Tracking Guide

Use consistent UTM parameters on **external marketing links only**. Do not append UTMs to internal site navigation.

## Standard parameters

| Parameter | Purpose | Example |
|---|---|---|
| `utm_source` | Platform / origin | `instagram`, `x`, `facebook`, `linkedin` |
| `utm_medium` | Channel type | `social`, `email`, `referral`, `cpc` |
| `utm_campaign` | Campaign name | `fayframe_launch` |
| `utm_content` | Creative / placement variant (optional) | `story_01`, `feed_carousel` |
| `utm_term` | Paid keyword (optional) | rarely used for organic social |

## Social templates

### Instagram

```
https://fayframe.com/?utm_source=instagram&utm_medium=social&utm_campaign=fayframe_launch
```

Tool deep links:

```
https://fayframe.com/studio?utm_source=instagram&utm_medium=social&utm_campaign=fayframe_launch
https://fayframe.com/remove-background?utm_source=instagram&utm_medium=social&utm_campaign=fayframe_launch
```

### X (Twitter)

```
https://fayframe.com/?utm_source=x&utm_medium=social&utm_campaign=fayframe_launch
```

### Facebook

```
https://fayframe.com/?utm_source=facebook&utm_medium=social&utm_campaign=fayframe_launch
```

### LinkedIn

```
https://fayframe.com/?utm_source=linkedin&utm_medium=social&utm_campaign=fayframe_launch
```

### Email

```
https://fayframe.com/pricing?utm_source=newsletter&utm_medium=email&utm_campaign=fayframe_launch
```

## Campaign naming

- Prefer lowercase snake_case: `fayframe_launch`, `pro_yearly_push`, `sponsor_q1`.
- Keep `utm_campaign` stable for the life of a campaign so GA4 acquisition reports aggregate cleanly.
- Use `utm_content` for A/B creative differences; do not invent a new campaign name per creative.

## Rules

1. **Do not overwrite** existing UTM parameters already present on a URL.
2. **Do not attach** campaign parameters to internal links (`SiteHeader`, CTAs between Fayframe pages).
3. Landing-page `page_view` paths keep only allowlisted UTM keys (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`). Other query params are stripped before GA path reporting.
4. Prefer tool landings (`/studio`, `/remove-background`, `/pricing`, `/advertise`) when the creative’s intent is clear.
5. Paid ads may use `utm_medium=paid_social` or `cpc` when spend is involved; organic posts use `social`.

## Expected GA4 channel mapping

| Source / medium | Typical default channel group |
|---|---|
| `(direct) / (none)` | Direct |
| `google / organic` | Organic Search |
| `instagram / social` | Organic Social |
| `x / social` | Organic Social |
| `facebook / social` | Organic Social |
| `linkedin / social` | Organic Social |
| `* / paid_social` or `* / cpc` | Paid Social / Paid Search |
| `newsletter / email` | Email |

## Verification

1. Open a UTM link in an incognito window.
2. Accept analytics cookies.
3. Confirm Realtime → Traffic sources (or DebugView) shows the expected source/medium/campaign.
4. After processing delay, check **Traffic acquisition** and **User acquisition**.
