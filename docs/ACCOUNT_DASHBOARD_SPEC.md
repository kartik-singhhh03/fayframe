# Account dashboard specification

## Goals
- Real Google / Supabase identity only (no `local@localhost` fake customers).
- Profile, plan, billing portal, privacy, and safe deletion.
- Pro state from webhook-backed `profiles` columns.
- Sponsorship remains a separate product (`/account/sponsorships`).

## Routes
| Path | Purpose |
| --- | --- |
| `/account` | Dashboard |
| `/api/account/me` | Ensure + load profile |
| `/api/account/profile` | PATCH display name |
| `/api/account/delete` | Confirmed account deletion |
| `/api/billing/portal` | Dodo portal (profile-linked customer id only) |

## Profile fields (client-editable)
- `full_name` only (billing/paid fields protected by DB trigger)

## Plan display
- Free vs Pro via `profileIsPro` / `isEntitled`
- Status, interval, period end, cancel-at-period-end when present
- Prices from `lib/billing/plans.ts`
