export type PromoCampaignStatus =
  | "draft"
  | "scheduled"
  | "active"
  | "paused"
  | "expired"
  | "archived";

export type PromoDiscountType = "none" | "percentage" | "fixed";
export type PromoEligiblePlan = "pro_monthly" | "pro_yearly" | "pro_both";
export type PromoPlacement = "homepage_top" | "pricing" | "marketing_selected";
export type PromoTheme = "forest_ivory" | "sage_cream" | "editorial_dark";
export type PromoDisplayFrequency =
  | "always"
  | "once_per_campaign"
  | "once_per_session";
export type PromoPurchaseMetric =
  | "active_pro_subscribers"
  | "campaign_period_purchases";

export type PromoCampaignRow = {
  id: string;
  name: string;
  headline: string;
  subtitle: string | null;
  badge_text: string | null;
  description: string | null;
  discount_type: PromoDiscountType;
  discount_value: number | null;
  discount_code: string | null;
  eligible_plan: PromoEligiblePlan;
  eligible_product_id: string | null;
  display_original_price: string | null;
  display_discounted_price: string | null;
  discount_verified: boolean;
  discount_verified_at: string | null;
  discount_verification_notes: string | null;
  cta_label: string;
  cta_url: string;
  cta_deep_link: string | null;
  cta_new_tab: boolean;
  placement: PromoPlacement;
  pages: string[];
  theme: PromoTheme;
  show_desktop: boolean;
  show_mobile: boolean;
  dismissible: boolean;
  display_frequency: PromoDisplayFrequency;
  status: PromoCampaignStatus;
  starts_at: string | null;
  ends_at: string | null;
  show_countdown: boolean;
  auto_activate: boolean;
  auto_expire: boolean;
  show_purchase_social_proof: boolean;
  purchase_metric_type: PromoPurchaseMetric;
  social_proof_label: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
  published_at: string | null;
};

export type PromoCampaignPublic = {
  id: string;
  headline: string;
  subtitle: string | null;
  badgeText: string | null;
  discountType: PromoDiscountType;
  discountValue: number | null;
  discountCode: string | null;
  eligiblePlan: PromoEligiblePlan;
  displayOriginalPrice: string | null;
  displayDiscountedPrice: string | null;
  ctaLabel: string;
  ctaUrl: string;
  ctaDeepLink: string | null;
  ctaNewTab: boolean;
  theme: PromoTheme;
  showDesktop: boolean;
  showMobile: boolean;
  dismissible: boolean;
  displayFrequency: PromoDisplayFrequency;
  endsAt: string | null;
  showCountdown: boolean;
  showPurchaseSocialProof: boolean;
  socialProofLabel: string;
  socialProofCount: number | null;
  discountRedeemable: boolean;
};

export type PromoCampaignInput = {
  name: string;
  headline: string;
  subtitle?: string;
  badgeText?: string;
  description?: string;
  discountType?: PromoDiscountType;
  discountValue?: number | null;
  discountCode?: string | null;
  eligiblePlan?: PromoEligiblePlan;
  ctaLabel?: string;
  ctaUrl?: string;
  ctaDeepLink?: string | null;
  ctaNewTab?: boolean;
  placement?: PromoPlacement;
  pages?: string[];
  theme?: PromoTheme;
  showDesktop?: boolean;
  showMobile?: boolean;
  dismissible?: boolean;
  displayFrequency?: PromoDisplayFrequency;
  status?: PromoCampaignStatus;
  startsAt?: string | null;
  endsAt?: string | null;
  showCountdown?: boolean;
  autoActivate?: boolean;
  autoExpire?: boolean;
  showPurchaseSocialProof?: boolean;
  purchaseMetricType?: PromoPurchaseMetric;
  socialProofLabel?: string;
};
