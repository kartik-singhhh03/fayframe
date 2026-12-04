-- Promotional campaigns (admin-managed Pro marketing banners).
-- Does not grant entitlements; does not enable Dodo Live Mode.
-- Social proof counts must come from verified production payment state only.

CREATE TABLE IF NOT EXISTS public.promo_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  headline text NOT NULL,
  subtitle text,
  badge_text text,
  description text,

  discount_type text NOT NULL DEFAULT 'none'
    CHECK (discount_type IN ('none', 'percentage', 'fixed')),
  discount_value numeric(12, 2),
  discount_code text,
  eligible_plan text NOT NULL DEFAULT 'pro_monthly'
    CHECK (eligible_plan IN ('pro_monthly', 'pro_yearly', 'pro_both')),
  eligible_product_id text,
  -- Display prices are derived server-side from FAYFRAME_PLANS; stored for audit only.
  display_original_price text,
  display_discounted_price text,
  discount_verified boolean NOT NULL DEFAULT false,
  discount_verified_at timestamptz,
  discount_verification_notes text,

  cta_label text NOT NULL DEFAULT 'Get Pro',
  cta_url text NOT NULL DEFAULT '/pricing',
  cta_deep_link text,
  cta_new_tab boolean NOT NULL DEFAULT false,

  placement text NOT NULL DEFAULT 'homepage_top'
    CHECK (placement IN ('homepage_top', 'pricing', 'marketing_selected')),
  pages text[] NOT NULL DEFAULT ARRAY['/']::text[],
  theme text NOT NULL DEFAULT 'forest_ivory'
    CHECK (theme IN ('forest_ivory', 'sage_cream', 'editorial_dark')),
  show_desktop boolean NOT NULL DEFAULT true,
  show_mobile boolean NOT NULL DEFAULT true,
  dismissible boolean NOT NULL DEFAULT true,
  display_frequency text NOT NULL DEFAULT 'once_per_campaign'
    CHECK (display_frequency IN ('always', 'once_per_campaign', 'once_per_session')),

  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'scheduled', 'active', 'paused', 'expired', 'archived')),
  starts_at timestamptz,
  ends_at timestamptz,
  show_countdown boolean NOT NULL DEFAULT false,
  auto_activate boolean NOT NULL DEFAULT true,
  auto_expire boolean NOT NULL DEFAULT true,

  show_purchase_social_proof boolean NOT NULL DEFAULT false,
  purchase_metric_type text NOT NULL DEFAULT 'active_pro_subscribers'
    CHECK (purchase_metric_type IN (
      'active_pro_subscribers',
      'campaign_period_purchases'
    )),
  social_proof_label text NOT NULL DEFAULT 'creators have upgraded to Fayframe Pro',

  created_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz NULL,
  published_at timestamptz NULL,

  CONSTRAINT promo_campaigns_name_len CHECK (char_length(name) BETWEEN 1 AND 80),
  CONSTRAINT promo_campaigns_headline_len CHECK (char_length(headline) BETWEEN 1 AND 120),
  CONSTRAINT promo_campaigns_window_chk CHECK (
    starts_at IS NULL OR ends_at IS NULL OR starts_at < ends_at
  ),
  CONSTRAINT promo_campaigns_discount_value_chk CHECK (
    discount_type = 'none'
    OR (discount_value IS NOT NULL AND discount_value > 0)
  ),
  CONSTRAINT promo_campaigns_pct_chk CHECK (
    discount_type <> 'percentage'
    OR (discount_value IS NOT NULL AND discount_value > 0 AND discount_value <= 100)
  )
);

CREATE INDEX IF NOT EXISTS promo_campaigns_status_idx
  ON public.promo_campaigns (status, placement, starts_at, ends_at);

CREATE INDEX IF NOT EXISTS promo_campaigns_schedule_idx
  ON public.promo_campaigns (starts_at, ends_at)
  WHERE status IN ('scheduled', 'active');

-- At most one non-paused competing banner per placement among active/scheduled.
-- Enforced in application service; partial unique helps active-only conflicts.
CREATE UNIQUE INDEX IF NOT EXISTS promo_campaigns_one_active_placement_idx
  ON public.promo_campaigns (placement)
  WHERE status = 'active';

CREATE TABLE IF NOT EXISTS public.promo_campaign_audit_log (
  id bigserial PRIMARY KEY,
  campaign_id uuid REFERENCES public.promo_campaigns(id) ON DELETE SET NULL,
  admin_user_id uuid NULL,
  admin_email text,
  action text NOT NULL,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS promo_campaign_audit_campaign_idx
  ON public.promo_campaign_audit_log (campaign_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.promo_campaign_events (
  id bigserial PRIMARY KEY,
  campaign_id uuid NOT NULL REFERENCES public.promo_campaigns(id) ON DELETE CASCADE,
  event_type text NOT NULL
    CHECK (event_type IN (
      'impression',
      'cta_click',
      'dismiss',
      'checkout_start',
      'conversion'
    )),
  visitor_hash text,
  user_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  path text,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS promo_campaign_events_campaign_idx
  ON public.promo_campaign_events (campaign_id, event_type, created_at DESC);

CREATE INDEX IF NOT EXISTS promo_campaign_events_dedupe_idx
  ON public.promo_campaign_events (campaign_id, event_type, visitor_hash, created_at DESC);

ALTER TABLE public.promo_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_campaign_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_campaign_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.promo_campaigns FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.promo_campaign_audit_log FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.promo_campaign_events FROM PUBLIC, anon, authenticated;

-- Public eligible campaign (single row max for homepage_top via unique active index).
CREATE OR REPLACE FUNCTION public.promo_campaigns_public_active(
  p_path text DEFAULT '/',
  p_placement text DEFAULT NULL
)
RETURNS SETOF public.promo_campaigns
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT c.*
  FROM public.promo_campaigns c
  WHERE c.status IN ('active', 'scheduled')
    AND (c.starts_at IS NULL OR c.starts_at <= now())
    AND (c.ends_at IS NULL OR c.ends_at > now())
    AND (p_placement IS NULL OR c.placement = p_placement)
    AND (
      c.placement = 'homepage_top' AND p_path = '/'
      OR c.placement = 'pricing' AND p_path = '/pricing'
      OR c.placement = 'marketing_selected' AND p_path = ANY (c.pages)
    )
  ORDER BY c.published_at DESC NULLS LAST, c.updated_at DESC
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.promo_campaigns_public_active(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.promo_campaigns_public_active(text, text) TO anon, authenticated;

COMMENT ON TABLE public.promo_campaigns IS
  'Admin promotional campaigns. Banner visibility is schedule+status gated server-side. Never grants Pro.';
COMMENT ON TABLE public.promo_campaign_events IS
  'Privacy-conscious campaign analytics (hashed visitor id, no PII/payment payloads).';
