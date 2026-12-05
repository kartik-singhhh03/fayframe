import { NextResponse } from "next/server";
import {
  applyVisitorCookie,
  readExportQuota,
  resolveQuotaSubject,
} from "@/lib/billing/export-quota-server";
import { FREE_DOWNLOAD_LIMIT } from "@/lib/billing/download-quota";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const subject = await resolveQuotaSubject();
    const quota = await readExportQuota(subject);

    if (!quota.ok) {
      const res = NextResponse.json(
        {
          ok: false,
          isPro: false,
          downloadsUsed: 0,
          downloadsRemaining: 0,
          limit: FREE_DOWNLOAD_LIMIT,
          exhausted: true,
          error: "error" in quota ? quota.error : "quota_unavailable",
        },
        { status: 503 }
      );
      applyVisitorCookie(res, subject.setVisitorCookie);
      return res;
    }

    const res = NextResponse.json({
      ok: true,
      isPro: quota.isPro,
      downloadsUsed: quota.downloadsUsed,
      downloadsRemaining: quota.isPro ? null : quota.downloadsRemaining,
      limit: FREE_DOWNLOAD_LIMIT,
      exhausted: quota.exhausted,
    });
    applyVisitorCookie(res, subject.setVisitorCookie);
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "quota_unavailable";
    return NextResponse.json(
      {
        ok: false,
        isPro: false,
        downloadsUsed: 0,
        downloadsRemaining: 0,
        limit: FREE_DOWNLOAD_LIMIT,
        exhausted: true,
        error: message,
      },
      { status: 503 }
    );
  }
}
