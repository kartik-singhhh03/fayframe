import { isEntitled } from "./entitlements";

/** Client-safe feature gates. Always re-check paid status from Supabase profile. */
export type ProFeature =
  | "pdf_export"
  | "hd_export"
  | "mask_refine"
  | "advanced_image"
  | "premium_presets"
  | "advanced_typography"
  | "premium_fonts";

const FREE_PRESET_IDS = new Set([
  "bold-creator",
  "sports-energy",
  "cinematic",
  "minimal",
]);

export function profileIsPro(profile: {
  paid?: boolean | null;
  subscription_status?: string | null;
} | null | undefined) {
  if (!profile) return false;
  return isEntitled(profile);
}

export function canUseFeature(
  feature: ProFeature,
  profile: { paid?: boolean | null; subscription_status?: string | null } | null
) {
  if (profileIsPro(profile)) return true;
  // Product policy: the free editor is fully unlocked. The only hard gate is
  // successful download count (server-side). Editing features stay available.
  if (
    feature === "mask_refine" ||
    feature === "advanced_image" ||
    feature === "premium_presets" ||
    feature === "advanced_typography" ||
    feature === "premium_fonts" ||
    feature === "pdf_export" ||
    feature === "hd_export"
  ) {
    return true;
  }
  return false;
}

export function isPresetFree(presetId: string) {
  return FREE_PRESET_IDS.has(presetId);
}

export function maxFreeExportEdge() {
  return 1920;
}
