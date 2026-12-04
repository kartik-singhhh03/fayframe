# Production readiness

## Verdict

**Not production-ready for proprietary commercial launch** until AGPL/IMG.LY path, Dodo sandbox (INR + USD), live-checkout gate review, and human E2E on both tools are complete.

Build green ≠ launch ready.

## Product surface

| Public | Private / noindex |
|--------|-------------------|
| `/`, `/text-behind-image`, `/remove-background`, `/pricing`, legal/how-to | `/studio`, `/account`, `/api/*` |

## Payments

- Provider: **Dodo only** (Stripe code removed)
- Catalogue: USD $2.99 / $24.99; India INR ₹149 / ₹999 (dashboard localized pricing)
- Display geo: `/api/geo` (hint only)
- Live gate: `DODO_LIVE_CHECKOUT_ENABLED=false` until clearance

## Engineering gates

| Gate | Command |
|------|---------|
| Lint | `npm run lint` |
| Typecheck | `npm run typecheck` |
| Tests | `npm run test` (billing, SEO, mask coords/brush/edges) |
| Build | `npm run build` |

## Remove Background / mask refine

- Basic refine is free; see `docs/MASK_REFINEMENT_IMPLEMENTATION.md`.
- Transparent PNG/WebP export remains free; alpha notes in `docs/EXPORT_ALPHA_QUALITY.md`.
- QA matrix: `docs/REMOVE_BACKGROUND_QA.md` (automated math tests ran; full brush-cursor browser checks remain manual).
