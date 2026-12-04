# Google OAuth setup

1. Google Cloud Console → APIs & Services → Credentials → Create OAuth client (Web).
2. Authorized JavaScript origins: `http://localhost:3000`, production origin.
3. Authorized redirect URIs: the **Supabase** callback URL shown in Auth → Google (not a custom Fayframe path unless you added one).
4. Copy Client ID + Client Secret into Supabase → Authentication → Providers → Google.
5. Set `NEXT_PUBLIC_SITE_URL` to the public site origin used after login (`/studio`).

## Verify

- Guest can open `/studio` without login.
- “Sign in with Google” completes and loads `profiles` row.
- Logout returns to guest-capable studio.
