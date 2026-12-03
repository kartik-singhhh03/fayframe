# Regression Checklist — Text Behind MVP

## Segmentation

- [ ] Upload JPG/PNG/WebP  
- [ ] Progress indicator while separating subject  
- [ ] Cutout aligns with original (contain)  
- [ ] Editing text does **not** re-run segmentation  
- [ ] Mode/preset changes keep the same cutout  

## Typography

- [ ] Add / duplicate / delete layers  
- [ ] Preset apply replaces editable layers  
- [ ] Font, size, weight, colour, opacity, rotation  
- [ ] Letter spacing / tilt (Pro-gated when unpaid)  
- [ ] Outline + depth behind/front  
- [ ] Hide / lock layer  

## Export

- [ ] PNG / JPEG / WebP download  
- [ ] Each social size renders at target resolution  
- [ ] Subject/text alignment matches canvas preview  

## Auth & billing (no prod secrets required for code presence)

- [ ] Guest editor loads  
- [ ] Sign-in UI available  
- [ ] `/api/billing/checkout` route still present  
- [ ] `/api/billing/webhook` route still present  
- [ ] `/pricing` checkout button still posts to Dodo route  

## Ads

- [ ] AdSense script in layout  
- [ ] Landing slot renders on `/`  
- [ ] No ad unit overlaid on studio canvas/export controls  

## Negative (must NOT appear)

- [ ] No Pop-Out / Poster tabs in studio header  
- [ ] No homepage CTAs for Polaroid / Phone / Paper / Magazine / Poster  
- [ ] Pricing does not claim “all three studios”  
