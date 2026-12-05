/**
 * Central GA4 event taxonomy for Fayframe.
 * Fire only via track() after analytics consent.
 */

export const AnalyticsEvents = {
  // Acquisition
  page_view: "page_view",
  landing_page_view: "landing_page_view",
  navigation_click: "navigation_click",
  external_link_click: "external_link_click",

  // Auth (method only — never email / tokens)
  sign_up: "sign_up",
  login: "login",
  logout: "logout",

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
  export_started: "export_started",
  export_completed: "export_completed",
  export_failed: "export_failed",

  // Background remover
  remove_bg_open: "remove_bg_open",
  background_removal_started: "background_removal_started",
  background_removal_completed: "background_removal_completed",
  background_removal_failed: "background_removal_failed",
  transparent_preview_opened: "transparent_preview_opened",
  download_completed: "download_completed",

  // Pricing / conversion (purchase is server/MP only — not client redirect)
  view_item: "view_item",
  select_item: "select_item",
  begin_checkout: "begin_checkout",

  // Campaigns
  campaign_impression: "campaign_impression",
  campaign_click: "campaign_click",
  campaign_dismiss: "campaign_dismiss",
  campaign_checkout_started: "campaign_checkout_started",

  // Sponsorships
  sponsor_section_view: "sponsor_section_view",
  sponsor_card_click: "sponsor_card_click",
  advertise_cta_click: "advertise_cta_click",
  sponsor_application_started: "sponsor_application_started",
  sponsor_application_submitted: "sponsor_application_submitted",

  // Public demo portfolio gallery (consent-gated via track())
  demo_gallery_view: "demo_gallery_view",
  demo_image_open: "demo_image_open",
  demo_image_close: "demo_image_close",
} as const;

export type AnalyticsEventName =
  (typeof AnalyticsEvents)[keyof typeof AnalyticsEvents];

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
