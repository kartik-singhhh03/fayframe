# Fayframe AI Crawler Policy

**Site:** https://fayframe.com  
**Owner decision date:** 2026-12-05  

This document records crawler permissions for search discoverability vs model training. Policies change — re-check official vendor docs before altering `app/robots.ts`.

## Goals

1. Keep **search** crawlers able to discover public Fayframe pages.  
2. Keep **private** app surfaces disallowed (`/studio`, `/account`, `/admin`, `/api/`, …).  
3. Do **not** silently grant **model-training** crawl permission.  
4. Never confuse AI-search bots with training bots.

## Current robots decisions (code)

| Crawler | Role (vendor-documented) | Fayframe policy |
|---|---|---|
| `*` (includes Googlebot, Bingbot) | General web search | Allow public; disallow private prefixes |
| `OAI-SearchBot` | ChatGPT Search indexing | **Allow** public |
| `Claude-SearchBot` | Claude search | **Allow** public |
| `Claude-User` | User-initiated Claude fetch | **Allow** public |
| `GPTBot` | OpenAI training-oriented crawl | **Disallow** `/` |
| `ClaudeBot` | Anthropic training-oriented crawl | **Disallow** `/` |

Private disallow prefixes always apply to allowed agents: `/studio`, `/app`, `/account`, `/dashboard`, `/admin`, `/api/`, `/auth/`, `/advertise/status`, `/advertise/pay`, `/go/`.

## Google Search vs Google-Extended

- **Googlebot** must remain able to crawl public pages for Google Search (including Search AI features that use Search infrastructure).  
- **Google-Extended** is a separate control related to certain non-Search Gemini / grounding uses — it is **not** the same as blocking Google Search.  
- Fayframe does **not** currently emit a special Google-Extended disallow. Revisit only with an explicit owner decision after reading Google’s latest docs.

## Perplexity and others

- Do not invent crawler user-agent names.  
- Before adding Perplexity (or other) rules, confirm the official bot identity and robots semantics.  
- Default `*` rules already allow public pages for well-behaved general crawlers.

## What robots.txt does not do

- It is **not** authentication.  
- Private pages also use `noindex` + real auth.  
- Disallow does not guarantee a bot will comply.

## Changing this policy

1. Update this document.  
2. Update `app/robots.ts`.  
3. Extend `scripts/seo-smoke.mjs` assertions.  
4. Re-fetch https://fayframe.com/robots.txt after deploy.

Training crawl enablement for `GPTBot` / `ClaudeBot` requires **explicit owner approval**.
