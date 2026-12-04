# Performance report

## Design constraints

- Homepage must **not** import IMG.LY segmentation.
- Editors dynamically use browser workers; model assets load on demand.
- Demo portraits use optimized static files under `/public/demos` with caching headers.

## Bundle / route notes

| Area | Strategy |
| --- | --- |
| Marketing `/` | Static-friendly client islands (presence, sponsors, pricing teaser) |
| `/studio` | Large client editor chunk — expected |
| `/remove-background` | Separate workspace chunk |
| API | Node functions; no ML in serverless |

## Assets

Heaviest marketing assets: hero cream PNG + portrait demos. Prefer `unoptimized` only where alpha/cache-bust required; otherwise Next Image + `sizes`.

## Metrics (measure on Preview)

| Metric | Target | Status |
| --- | --- | --- |
| LCP (mobile) | < 2.5s | NOT TESTED on Preview |
| CLS | < 0.1 | NOT TESTED |
| INP | < 200ms | NOT TESTED |
| Homepage JS | Minimize editor code | PASS (no ML on `/`) |

Run Lighthouse against the **Preview URL**, not only `localhost`.
