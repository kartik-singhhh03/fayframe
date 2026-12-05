/**
 * Central GA4 event taxonomy for Fayframe.
 * Fire only via track() after analytics consent.
 *
 * Naming notes:
 * - Existing production event strings are preserved for historical continuity
 *   (e.g. editor_open, generation_*). Spec aliases are documented in
 *   docs/analytics/FAYFRAME_COMPLETE_GA4_ANALYTICS_REPORT.md.
 * - Never send PII, image bytes, editor text, or unbounded IDs.
 */

export const AnalyticsEvents = {
  // Acquisition / navigation
  page_view: "page_view",
  landing_page_view: "landing_page_view",
  navigation_click: "navigation_click",
  external_link_click: "external_link_click",

  // Auth (method only — never email / tokens)
  sign_up: "sign_up",
  login: "login",
  logout: "logout",
  auth_prompt_shown: "auth_prompt_shown",
  auth_resume_started: "auth_resume_started",
  auth_resume_completed: "auth_resume_completed",
  auth_resume_failed: "auth_resume_failed",

  // Text Behind Image
  editor_open: "editor_open",
  image_upload_started: "image_upload_started",
  image_upload_completed: "image_upload_completed",
  image_upload_failed: "image_upload_failed",
  generation_started: "generation_started",
  generation_completed: "generation_completed",
  generation_failed: "generation_failed",
  font_selected: "font_selected",
  template_selected: "template_selected",
  text_style_changed: "text_style_changed",
  text_layer_added: "text_layer_added",
  style_preset_selected: "style_preset_selected",
  mask_refinement_opened: "mask_refinement_opened",
  mask_refinement_completed: "mask_refinement_completed",
  export_started: "export_started",
  export_completed: "export_completed",
  export_failed: "export_failed",

  // Background remover
  remove_bg_open: "remove_bg_open",
  background_removal_started: "background_removal_started",
  background_removal_completed: "background_removal_completed",
  background_removal_failed: "background_removal_failed",
  transparent_preview_opened: "transparent_preview_opened",
  background_changed: "background_changed",
  download_completed: "download_completed",

  // Pricing / conversion (purchase is webhook-verified only — never client-side)
  pricing_viewed: "pricing_viewed",
  plan_selected: "plan_selected",
  view_item: "view_item",
  select_item: "select_item",
  begin_checkout: "begin_checkout",
  checkout_blocked: "checkout_blocked",

  // Campaigns / house promotions
  campaign_impression: "campaign_impression",
  campaign_click: "campaign_click",
  campaign_dismiss: "campaign_dismiss",
  campaign_checkout_started: "campaign_checkout_started",
  house_promotion_clicked: "house_promotion_clicked",
  promo_banner_viewed: "promo_banner_viewed",
  promo_banner_clicked: "promo_banner_clicked",

  // Sponsorships / advertise
  sponsor_section_view: "sponsor_section_view",
  sponsor_card_click: "sponsor_card_click",
  advertise_cta_click: "advertise_cta_click",
  advertise_page_viewed: "advertise_page_viewed",
  advertise_form_started: "advertise_form_started",
  advertise_form_submitted: "advertise_form_submitted",
  sponsor_application_started: "sponsor_application_started",
  sponsor_application_submitted: "sponsor_application_submitted",
  /** GA4 recommended lead event — sponsor enquiry submitted only */
  generate_lead: "generate_lead",

  // Public demo portfolio gallery
  demo_gallery_view: "demo_gallery_view",
  demo_image_open: "demo_image_open",
  demo_image_close: "demo_image_close",
} as const;

export type AnalyticsEventName =
  (typeof AnalyticsEvents)[keyof typeof AnalyticsEvents];

/** Controlled tool identifiers. */
export type AnalyticsTool =
  | "text_behind_image"
  | "remove_background"
  | "pricing"
  | "advertise"
  | "sponsors";

/** Controlled upload sources. */
export type FileSource =
  | "gallery"
  | "camera"
  | "drag_drop"
  | "sample"
  | "unknown";

export function imageSizeBucket(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "unknown";
  if (bytes < 500_000) return "lt_500kb";
  if (bytes < 2_000_000) return "500kb_2mb";
  if (bytes < 8_000_000) return "2mb_8mb";
  if (bytes < 25_000_000) return "8mb_25mb";
  return "gte_25mb";
}

export function fileTypeCategory(mimeOrName: string): string {
  const v = mimeOrName.toLowerCase();
  if (v.includes("jpeg") || v.includes("jpg")) return "jpeg";
  if (v.includes("png")) return "png";
  if (v.includes("webp")) return "webp";
  return "other";
}

export function exportFormatCategory(format: string): string {
  const v = format.toLowerCase();
  if (v.includes("png")) return "png";
  if (v.includes("jpeg") || v.includes("jpg")) return "jpeg";
  if (v.includes("webp")) return "webp";
  if (v.includes("pdf")) return "pdf";
  return "other";
}

export function checkoutBlockReason(
  reason: string
):
  | "payments_disabled"
  | "not_signed_in"
  | "quota"
  | "unavailable"
  | "validation"
  | "other" {
  const v = reason.toLowerCase();
  if (v.includes("disabled") || v.includes("unavailable")) return "unavailable";
  if (v.includes("sign") || v.includes("auth") || v.includes("login"))
    return "not_signed_in";
  if (v.includes("quota") || v.includes("limit")) return "quota";
  if (v.includes("valid")) return "validation";
  if (v.includes("payment")) return "payments_disabled";
  return "other";
}
