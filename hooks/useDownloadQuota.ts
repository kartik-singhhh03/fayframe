"use client";

import { useCallback, useEffect, useState } from "react";
import type { DownloadQuotaState } from "@/lib/billing/download-quota";
import {
  FREE_DOWNLOAD_LIMIT,
  newExportIdempotencyKey,
} from "@/lib/billing/download-quota";

const INITIAL: DownloadQuotaState = {
  ok: false,
  isPro: false,
  downloadsUsed: 0,
  downloadsRemaining: FREE_DOWNLOAD_LIMIT,
  limit: FREE_DOWNLOAD_LIMIT,
  exhausted: false,
  error: undefined,
};

function parseQuota(data: unknown): DownloadQuotaState {
  if (!data || typeof data !== "object") {
    return { ...INITIAL, ok: false, exhausted: true, error: "invalid_response" };
  }
  const row = data as Record<string, unknown>;
  const isPro = row.isPro === true;
  const remainingRaw = row.downloadsRemaining;
  const remaining =
    isPro
      ? Number.POSITIVE_INFINITY
      : typeof remainingRaw === "number"
        ? remainingRaw
        : remainingRaw === null
          ? Number.POSITIVE_INFINITY
          : 0;
  return {
    ok: row.ok === true,
    isPro,
    downloadsUsed: typeof row.downloadsUsed === "number" ? row.downloadsUsed : 0,
    downloadsRemaining: remaining,
    limit: typeof row.limit === "number" ? row.limit : FREE_DOWNLOAD_LIMIT,
    exhausted: row.exhausted === true || (!isPro && remaining <= 0),
    error: typeof row.error === "string" ? row.error : undefined,
  };
}

export function useDownloadQuota() {
  const [quota, setQuota] = useState<DownloadQuotaState>(INITIAL);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/exports/quota", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      const parsed = parseQuota(data);
      setQuota(parsed);
      setError(!parsed.ok);
      return parsed;
    } catch {
      setError(true);
      setQuota({
        ...INITIAL,
        ok: false,
        exhausted: true,
        error: "network",
      });
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  /**
   * Reserve/consume one successful download after the file is ready.
   * Fail-closed: network/RPC errors return ok:false (do not download).
   */
  const consumeDownload = useCallback(
    async (toolName: string, idempotencyKey?: string) => {
      const key = idempotencyKey || newExportIdempotencyKey();
      try {
        const res = await fetch("/api/exports/consume", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idempotencyKey: key, toolName }),
        });
        const data = await res.json().catch(() => null);
        const parsed = parseQuota(data);
        if (parsed.ok) {
          setQuota(parsed);
          setError(false);
        } else if (data && typeof data === "object") {
          setQuota(parsed);
          setError(true);
        }
        return {
          ok: res.ok && parsed.ok,
          status: res.status,
          quota: parsed,
          idempotencyKey: key,
          code:
            data && typeof data === "object" && "code" in data
              ? String((data as { code?: unknown }).code || "")
              : "",
          message:
            data && typeof data === "object" && "error" in data
              ? String((data as { error?: unknown }).error || "")
              : "",
        };
      } catch {
        return {
          ok: false,
          status: 0,
          quota: null,
          idempotencyKey: key,
          code: "network",
          message: "Could not verify download allowance.",
        };
      }
    },
    []
  );

  return {
    quota,
    loading,
    error,
    refresh,
    consumeDownload,
    canDownload:
      !loading &&
      quota.ok &&
      (quota.isPro || quota.downloadsRemaining > 0),
  };
}
