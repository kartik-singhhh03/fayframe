/**
 * Fayframe MVP feature flags.
 *
 * Customer-facing product for first launch: Text Behind Image only.
 * Secondary tools remain in the codebase for a later release but must not
 * appear in navigation, homepage, studio chrome, or pricing claims.
 */

export const FEATURES = {
  textBehind: true,
  popOut: false,
  posterStudio: false,
  aiPoster: false,
  experimentalFrames: false,
} as const;

export type FeatureKey = keyof typeof FEATURES;

export function isFeatureEnabled(key: FeatureKey): boolean {
  return FEATURES[key] === true;
}

/** Studio modes exposed to customers when flags allow. */
export function getEnabledStudioModes(): Array<
  "text-behind" | "pop-out" | "poster"
> {
  const modes: Array<"text-behind" | "pop-out" | "poster"> = [];
  if (FEATURES.textBehind) modes.push("text-behind");
  if (FEATURES.popOut) modes.push("pop-out");
  if (FEATURES.posterStudio) modes.push("poster");
  return modes.length ? modes : ["text-behind"];
}
