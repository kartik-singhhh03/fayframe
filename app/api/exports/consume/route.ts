import { NextRequest, NextResponse } from "next/server";
import {
  applyVisitorCookie,
  consumeExportQuota,
  resolveQuotaSubject,
} from "@/lib/billing/export-quota-server";
import { FREE_DOWNLOAD_LIMIT } from "@/lib/billing/download-quota";
import { rateLimit } from "@/lib/billing/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    let body: {
      idempotencyKey?: unknown;
      toolName?: unknown;
    } = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    const idempotencyKey =
      typeof body.idempotencyKey === "string" ? body.idempotencyKey.trim() : "";
    if (idempotencyKey.length < 8 || idempotencyKey.length > 128) {
      return NextResponse.json(
        { ok: false, code: "invalid_idempotency", error: "Invalid export id." },
        { status: 400 }
      );
    }

    const toolName =
      typeof body.toolName === "string" ? body.toolName.slice(0, 64) : undefined;

    const subject = await resolveQuotaSubject();

    const rl = rateLimit({
      key: `export:consume:${subject.subjectKey}`,
      limit: 20,
      windowMs: 60_000,
    });
    if (!rl.ok) {
      const res = NextResponse.json(
        {
          ok: false,
          code: "rate_limited",
          error: "Too many export attempts. Wait a moment and try again.",
          downloadsRemaining: 0,
          limit: FREE_DOWNLOAD_LIMIT,
          exhausted: true,
        },
        { status: 429 }
      );
      applyVisitorCookie(res, subject.setVisitorCookie);
      return res;
    }

    // Fail closed: check remaining before consume for clearer UX, then atomic consume.
    const result = await consumeExportQuota({
      subject,
      idempotencyKey,
      toolName,
    });

    if (!result.ok) {
      const exhausted = result.code === "quota_exhausted" || result.exhausted;
      const res = NextResponse.json(
        {
          ok: false,
          code: result.code || "quota_exhausted",
          isPro: false,
          downloadsUsed: result.downloadsUsed,
          downloadsRemaining: 0,
          limit: FREE_DOWNLOAD_LIMIT,
          exhausted: true,
          error: exhausted
            ? "Your free downloads are used up. Upgrade to Pro for unlimited downloads."
            : "error" in result
              ? result.error
              : "Could not verify download allowance.",
        },
        { status: exhausted ? 402 : 503 }
      );
      applyVisitorCookie(res, subject.setVisitorCookie);
      return res;
    }

    const res = NextResponse.json({
      ok: true,
      isPro: result.isPro,
      duplicate: result.duplicate,
      downloadsUsed: result.downloadsUsed,
      downloadsRemaining: result.isPro ? null : result.downloadsRemaining,
      limit: FREE_DOWNLOAD_LIMIT,
      exhausted: result.exhausted,
    });
    applyVisitorCookie(res, subject.setVisitorCookie);
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "consume_failed";
    return NextResponse.json(
      {
        ok: false,
        code: "server_error",
        error: message,
        downloadsRemaining: 0,
        limit: FREE_DOWNLOAD_LIMIT,
        exhausted: true,
      },
      { status: 503 }
    );
  }
}
