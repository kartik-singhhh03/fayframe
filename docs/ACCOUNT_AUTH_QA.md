# Account auth QA

## Expected journey
1. `/account` → Sign in with Google
2. OAuth consent
3. Return to `/account`
4. Profile row created if missing (`handle_new_user` + `/api/account/me`)
5. Real name/email/avatar shown

## Cases
| Case | Expected |
| --- | --- |
| New Google user | Profile created once |
| Returning user | Same profile id |
| Cancel OAuth | Stay signed out |
| Expired session | Sign-in prompt |
| `NEXT_PUBLIC_LOCAL_EDITOR=true` | Account still requires real Google user (no fake email) |
| Missing profile row | Server ensures row |

## Notes
- Set `NEXT_PUBLIC_LOCAL_EDITOR=false` when validating production-like account UX.
- Configure Google redirect URLs for local + Preview + Production in Supabase.
