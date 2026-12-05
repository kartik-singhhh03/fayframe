/** Free successful-export download allowance (shared across Studio tools). */
export const FREE_DOWNLOAD_LIMIT = 3;

export type DownloadQuotaState = {
  ok: boolean;
  isPro: boolean;
  downloadsUsed: number;
  downloadsRemaining: number;
  limit: number;
  exhausted: boolean;
  error?: string;
};

export function formatFreeDownloadsLeft(
  state: Pick<
    DownloadQuotaState,
    "isPro" | "downloadsRemaining" | "exhausted" | "ok"
  > & { error?: string } | null | undefined,
  options?: { loading?: boolean; error?: boolean }
): string {
  if (options?.loading) return "Checking free downloads…";
  if (options?.error || (state && state.ok === false && Boolean(state.error))) {
    return "Couldn’t load download allowance — retry shortly";
  }
  if (!state) return "Checking free downloads…";
  if (state.isPro) return "Pro · unlimited downloads";
  if (state.exhausted || state.downloadsRemaining <= 0) {
    return "Your free downloads are used up";
  }
  const n = state.downloadsRemaining;
  return `${n} free download${n === 1 ? "" : "s"} remaining`;
}

export function newExportIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `exp_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}
