# Cost optimization

## Current plan assumptions

Do not invent Enterprise features. Typical Hobby/Pro considerations:

| Lever | Guidance |
| --- | --- |
| Function duration | Keep checkouts/webhooks short; cron `maxDuration=60` |
| Invocations | Presence ~45s heartbeat · rate-limited; avoid homepage SSR DB storms |
| Image optimization | Prefer compressed demos; cache `/demos` |
| Cron | Hourly sponsor expiry — verify Cron availability on your Vercel plan |
| Build minutes | Frozen lockfile CI; avoid unnecessary rebuilds |

## Spend alerts

Enable Vercel usage alerts in the dashboard. Track:

- Function GB-hours
- Image transformation count
- Cron executions

## Avoid

- Running segmentation on the server
- Global high `maxDuration`
- Polling APIs every second
- Revalidating the entire site on every sponsor click
