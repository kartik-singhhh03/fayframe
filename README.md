# Fayframe

**Make your photos stand out. Literally.**

Fayframe is a **Text Behind Image** editor: upload a photo, separate the subject on-device, place editable typography behind it, and export.

MVP feature flags live in `lib/config/features.ts` — Pop-Out and Poster remain in the codebase but are **disabled** for the public product surface.

## Local development

```bash
npm install
cp .env.example .env.local
# fill Supabase + optional Dodo keys
npm run dev
```

- Landing: http://localhost:3000  
- Editor: http://localhost:3000/studio  
- Pricing: http://localhost:3000/pricing  

Set `NEXT_PUBLIC_LOCAL_EDITOR=true` to bypass auth for local editor testing.  
Without that flag, guests can still open the editor; Google sign-in is optional for the first creation.

## Billing

Dodo Payments (test mode first). See `.env.example` and docs under `docs/`.

Stripe routes remain temporarily until Dodo checkout + webhooks are verified in your account.

## Docs

- `docs/TEXT_BEHIND_MVP_SCOPE.md`
- `docs/TEXT_BEHIND_LAUNCH_CHECKLIST.md`
- `docs/REGRESSION_CHECKLIST.md`
- `docs/LICENSING_STATUS.md`

## Licence notice

Upstream code is AGPL-3.0 and uses AGPL `@imgly/background-removal`.  
Commercial proprietary release is **not cleared** until licence obligations are resolved. See `docs/LICENSING_STATUS.md`.
