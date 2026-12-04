/**
 * Fayframe customer-facing product flags.
 *
 * Public tools: Text Behind Image + Remove Background.
 * Secondary studios remain in source but must stay hidden from nav/SEO/pricing.
 */

export const FEATURES = {
  textBehind: true,
  removeBackground: true,
  popOut: false,
  posterStudio: false,
  aiPoster: false,
  experimentalFrames: false,
} as const;

export type FeatureKey = keyof typeof FEATURES;

export function isFeatureEnabled(key: FeatureKey): boolean {
  return FEATURES[key] === true;
}

export function getEnabledStudioModes(): Array<"text-behind"> {
  return FEATURES.textBehind ? ["text-behind"] : ["text-behind"];
}
