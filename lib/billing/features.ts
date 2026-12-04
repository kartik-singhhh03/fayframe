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
  // Basic local mask refine is free for Remove Background + Text Behind.
  if (feature === "mask_refine") return true;
  // Free users keep core Text Behind; Pro gates advanced export / presets.
  return false;
}

export function isPresetFree(presetId: string) {
  return FREE_PRESET_IDS.has(presetId);
}

export function maxFreeExportEdge() {
  return 1920;
}
