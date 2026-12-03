# Text Behind — Launch Checklist

## Product

- [x] Homepage focused on Text Behind only  
- [x] Studio opens Text Behind with no Pop-Out/Poster tabs  
- [x] Feature flags in `lib/config/features.ts`  
- [x] Disabled-tool notice for `?mode=pop-out|poster`  
- [x] Pricing claims match Text Behind Free/Pro  
- [x] SEO metadata targets text-behind keywords  
- [x] Guest can open studio without mandatory login (`LOCAL_EDITOR` or guest profile)  
- [ ] Full visual QA pack with 7 hair/background cases (needs fixtures)  

## Export

- [x] PNG / JPEG / WebP selectors  
- [x] Sizes 1080², 1080×1350, 1080×1920, 1920×1080, original  
- [x] Uses `composeScene` then resize (not preview screenshot)  
- [ ] Manual verify preview ≈ export on real devices  

## SaaS

- [x] Supabase / Google OAuth code paths preserved  
- [x] Dodo billing routes preserved (product IDs unchanged)  
- [x] AdSense script + landing slot; no ads on canvas controls  
- [ ] Dodo sandbox end-to-end verification (blocked on credentials)  

## Licensing (must not claim cleared)

- [x] AGPL notices retained (`LICENSE`)  
- [x] IMG.LY dependency unchanged this phase  
- [ ] **BLOCKER:** Proprietary commercial launch requires AGPL compliance plan or licensed replacement for background-removal  

## Engineering

- [ ] Lint  
- [ ] Typecheck  
- [ ] Production build  
- [ ] Browser smoke: upload → segment → preset → export  
