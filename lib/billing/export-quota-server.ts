import { cookies } from "next/headers";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createServiceSupabase,
  isEntitled,
} from "@/lib/billing/entitlements";
import { FREE_DOWNLOAD_LIMIT } from "@/lib/billing/download-quota";
import {
  VISITOR_COOKIE,
  hashSessionId,
  issueVisitorToken,
  verifyVisitorToken,
  visitorCookieOptions,
} from "@/lib/presence/server";

export type QuotaSubject = {
  subjectKey: string;
  subjectType: "user" | "visitor";
  userId: string | null;
  visitorRawId: string | null;
  isPro: boolean;
  /** Set cookie if a new visitor token was issued */
  setVisitorCookie?: string;
};

function userSubjectKey(userId: string) {
  return `user:${userId}`;
}

function visitorSubjectKey(rawVisitorId: string) {
  return `visitor:${hashSessionId(rawVisitorId)}`;
}

async function loadProfileEntitlement(
  supabase: SupabaseClient,
  userId: string
): Promise<boolean> {
  const { data } = await supabase
    .from("profiles")
    .select("paid, subscription_status")
    .eq("id", userId)
    .maybeSingle();
  return isEntitled(data ?? {});
}

/**
 * Resolve authenticated user or signed visitor identity for export quota.
 * Ensures an HttpOnly visitor cookie exists for anonymous subjects.
 */
export async function resolveQuotaSubject(): Promise<QuotaSubject> {
  const cookieStore = cookies();
  const authClient = createRouteHandlerClient({ cookies });
  const {
    data: { session },
  } = await authClient.auth.getSession();

  if (session?.user?.id) {
    let isPro = false;
    try {
      const service = createServiceSupabase();
      isPro = await loadProfileEntitlement(service, session.user.id);
    } catch {
      isPro = false;
    }
    return {
      subjectKey: userSubjectKey(session.user.id),
      subjectType: "user",
      userId: session.user.id,
      visitorRawId: verifyVisitorToken(cookieStore.get(VISITOR_COOKIE)?.value),
      isPro,
    };
  }

  const existing = cookieStore.get(VISITOR_COOKIE)?.value;
  const verified = verifyVisitorToken(existing);
  if (verified) {
    return {
      subjectKey: visitorSubjectKey(verified),
      subjectType: "visitor",
      userId: null,
      visitorRawId: verified,
      isPro: false,
    };
  }

  const token = issueVisitorToken();
  const rawId = verifyVisitorToken(token);
  if (!rawId) {
    throw new Error("Could not issue visitor identity.");
  }
  return {
    subjectKey: visitorSubjectKey(rawId),
    subjectType: "visitor",
    userId: null,
    visitorRawId: rawId,
    isPro: false,
    setVisitorCookie: token,
  };
}

export function applyVisitorCookie(
  response: { cookies: { set: (name: string, value: string, opts: object) => void } },
  token: string | undefined
) {
  if (!token) return;
  response.cookies.set(VISITOR_COOKIE, token, visitorCookieOptions());
}

export async function readExportQuota(subject: QuotaSubject) {
  if (subject.isPro) {
    return {
      ok: true as const,
      isPro: true,
      downloadsUsed: 0,
      downloadsRemaining: Number.POSITIVE_INFINITY,
      limit: FREE_DOWNLOAD_LIMIT,
      exhausted: false,
    };
  }

  const supabase = createServiceSupabase();

  // Merge visitor → user when signed in with a prior visitor cookie.
  if (subject.userId && subject.visitorRawId) {
    const visitorKey = visitorSubjectKey(subject.visitorRawId);
    if (visitorKey !== subject.subjectKey) {
      await supabase.rpc("merge_export_download_usage", {
        p_visitor_key: visitorKey,
        p_user_key: subject.subjectKey,
        p_user_id: subject.userId,
      });
    }
  }

  const { data, error } = await supabase.rpc("get_export_download_quota", {
    p_subject_key: subject.subjectKey,
    p_limit: FREE_DOWNLOAD_LIMIT,
  });

  if (error) {
    return {
      ok: false as const,
      isPro: false,
      downloadsUsed: 0,
      downloadsRemaining: 0,
      limit: FREE_DOWNLOAD_LIMIT,
      exhausted: true,
      error: error.message,
    };
  }

  const row = (data || {}) as {
    ok?: boolean;
    downloads_used?: number;
    downloads_remaining?: number;
    limit?: number;
    exhausted?: boolean;
    error?: string;
  };

  if (row.ok === false) {
    return {
      ok: false as const,
      isPro: false,
      downloadsUsed: 0,
      downloadsRemaining: 0,
      limit: FREE_DOWNLOAD_LIMIT,
      exhausted: true,
      error: row.error || "quota_unavailable",
    };
  }

  const used = Math.max(0, Number(row.downloads_used) || 0);
  const remaining = Math.max(0, Number(row.downloads_remaining) || 0);

  return {
    ok: true as const,
    isPro: false,
    downloadsUsed: used,
    downloadsRemaining: remaining,
    limit: FREE_DOWNLOAD_LIMIT,
    exhausted: remaining <= 0 || Boolean(row.exhausted),
  };
}

export async function consumeExportQuota(input: {
  subject: QuotaSubject;
  idempotencyKey: string;
  toolName?: string;
}) {
  if (input.subject.isPro) {
    return {
      ok: true as const,
      isPro: true,
      duplicate: false,
      downloadsUsed: 0,
      downloadsRemaining: Number.POSITIVE_INFINITY,
      limit: FREE_DOWNLOAD_LIMIT,
      exhausted: false,
    };
  }

  const supabase = createServiceSupabase();

  if (input.subject.userId && input.subject.visitorRawId) {
    const visitorKey = visitorSubjectKey(input.subject.visitorRawId);
    if (visitorKey !== input.subject.subjectKey) {
      await supabase.rpc("merge_export_download_usage", {
        p_visitor_key: visitorKey,
        p_user_key: input.subject.subjectKey,
        p_user_id: input.subject.userId,
      });
    }
  }

  const { data, error } = await supabase.rpc("consume_export_download", {
    p_subject_key: input.subject.subjectKey,
    p_subject_type: input.subject.subjectType,
    p_idempotency_key: input.idempotencyKey,
    p_limit: FREE_DOWNLOAD_LIMIT,
    p_tool_name: input.toolName || null,
  });

  if (error) {
    return {
      ok: false as const,
      isPro: false,
      code: "rpc_error",
      downloadsUsed: 0,
      downloadsRemaining: 0,
      limit: FREE_DOWNLOAD_LIMIT,
      exhausted: true,
      error: error.message,
    };
  }

  const row = (data || {}) as {
    ok?: boolean;
    duplicate?: boolean;
    code?: string;
    downloads_used?: number;
    downloads_remaining?: number;
    limit?: number;
    exhausted?: boolean;
  };

  if (!row.ok) {
    return {
      ok: false as const,
      isPro: false,
      code: row.code || "quota_exhausted",
      downloadsUsed: Math.max(0, Number(row.downloads_used) || 0),
      downloadsRemaining: 0,
      limit: FREE_DOWNLOAD_LIMIT,
      exhausted: true,
    };
  }

  const used = Math.max(0, Number(row.downloads_used) || 0);
  const remaining = Math.max(0, Number(row.downloads_remaining) || 0);

  return {
    ok: true as const,
    isPro: false,
    duplicate: Boolean(row.duplicate),
    downloadsUsed: used,
    downloadsRemaining: remaining,
    limit: FREE_DOWNLOAD_LIMIT,
    exhausted: remaining <= 0 || Boolean(row.exhausted),
  };
}
