# Sponsorship launch checklist

- [ ] Migration applied
- [ ] Private + public storage buckets
- [ ] Dodo sponsor product (USD 5.99 / INR 299)
- [ ] First-cycle discount configured
- [ ] Env vars set (see `.env.example`)
- [ ] `SPONSOR_ADMIN_EMAILS` set
- [ ] Webhook receives sponsorship events in test_mode
- [ ] Sandbox journey: apply → pay → pending → approve → live → click
- [ ] Reject → refund verified once
- [ ] Slot hold race checked
- [ ] Confirm sponsorship webhook does not set `profiles.paid`
- [ ] Optional Resend emails
- [ ] Legal pages linked
- [ ] `DODO_SPONSOR_LIVE_ENABLED=true` only after clearance
