# Fayframe

**Make your photos break the frame.**

Fayframe is a creative photo studio built on the working Text Behind Image foundation:

1. **Pop-Out Studio** — Polaroid, phone, paper, magazine breakouts  
2. **Text Behind** — typography behind the subject cutout  
3. **Poster Studio** — sports, birthday, fashion, social, YouTube templates  

## Local development

```bash
npm install
cp .env.example .env.local
# fill Supabase + optional Dodo keys
npm run dev
```

- Landing: http://localhost:3000  
- Studio: http://localhost:3000/studio  
- Pricing: http://localhost:3000/pricing  

Set `NEXT_PUBLIC_LOCAL_EDITOR=true` to bypass auth for local editor testing.

## Billing

Dodo Payments (test mode first). See `.env.example` and `docs/FAYFRAME_PHASE0.md`.

Stripe routes remain temporarily until Dodo checkout + webhooks are verified in your account.

## Licence notice

Upstream code is AGPL-3.0 and uses AGPL `@imgly/background-removal`.  
Commercial proprietary release is **not cleared** until licence obligations are resolved.
