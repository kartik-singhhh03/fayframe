# Account billing QA

## Source of truth
Webhook-updated `profiles` columns (`paid`, `subscription_status`, `billing_interval`, period dates, `dodo_customer_id`).

## Checks
| Case | Expected |
| --- | --- |
| Free user | Free card + Explore Pro |
| Active Pro | Pro badge + Manage billing |
| Cancel at period end | Status copy reflects flag |
| Portal without customer id | Button disabled / clear message |
| Live checkout gated | Pricing notes availability |
| Sponsor payment | Does **not** flip Pro |

## Portal
`/api/billing/portal` loads `dodo_customer_id` from the authenticated profile only.
