# Sponsorship pricing

Central config: `lib/sponsors/pricing.ts` (`SPONSOR_PRICING`).

Display may use geo hint (`/api/geo`). **Final charge currency/amount is Dodo’s verified checkout** (localized pricing + first-cycle discount), never browser FX.

Dodo dashboard must mirror:

- USD catalogue $5.99/mo
- INR localized ₹299/mo
- First-cycle discount ≈ $2 / ₹100

Launch gate: `DODO_SPONSOR_LIVE_ENABLED=false`.
