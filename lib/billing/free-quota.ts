/** Free Text Behind generation allowance (per account / guest session). */
export const FREE_GENERATION_LIMIT = 2;

export function safeImagesGenerated(
  profile: { images_generated?: unknown } | null | undefined
): number {
  const raw = profile?.images_generated;
  if (typeof raw === "number" && Number.isFinite(raw) && raw >= 0) {
    return Math.floor(raw);
  }
  if (typeof raw === "string" && raw.trim() !== "") {
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 0) return Math.floor(n);
  }
  return 0;
}

export function freeGenerationsRemaining(
  profile: { images_generated?: unknown; paid?: boolean | null } | null | undefined,
  isPro = false
): number {
  if (isPro || profile?.paid) return Number.POSITIVE_INFINITY;
  return Math.max(0, FREE_GENERATION_LIMIT - safeImagesGenerated(profile));
}

/** True when the user may run another subject-separation / composition generation. */
export function canRunFreeGeneration(
  profile: { images_generated?: unknown; paid?: boolean | null } | null | undefined,
  isPro = false
): boolean {
  if (isPro || profile?.paid) return true;
  return freeGenerationsRemaining(profile, false) > 0;
}

export function formatFreeGenerationsLeft(
  profile: { images_generated?: unknown; paid?: boolean | null } | null | undefined,
  options?: { isPro?: boolean; loading?: boolean; error?: boolean }
): string {
  if (options?.loading) return "Checking free allowance…";
  if (options?.error) return "Couldn’t load free allowance — retry shortly";
  if (options?.isPro || profile?.paid) return "Pro · unlimited generations";
  const remaining = freeGenerationsRemaining(profile, false);
  if (!Number.isFinite(remaining) || Number.isNaN(remaining)) {
    return "Free allowance unavailable";
  }
  return `${remaining} free generation${remaining === 1 ? "" : "s"} left`;
}
