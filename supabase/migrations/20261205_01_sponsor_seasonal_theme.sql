-- Seasonal decoration settings for homepage sponsor showcase.
-- Uses existing app_settings; default is disabled / none.

INSERT INTO public.app_settings (key, value)
VALUES (
  'sponsor_seasonal_theme',
  '{"theme":"none","enabled":false,"startsAt":null,"endsAt":null,"showDesktop":true,"showMobile":true}'
)
ON CONFLICT (key) DO NOTHING;
