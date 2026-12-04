import type { NextRequest } from "next/server";

/**
 * Vercel Cron sends Authorization: Bearer $CRON_SECRET.
 * Reject missing/mismatched secrets with 401.
 */
export function assertCronAuthorized(req: NextRequest):
  | { ok: true }
  | { ok: false; status: 401 } {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return { ok: false, status: 401 };
  }
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${secret}`) {
    return { ok: false, status: 401 };
  }
  return { ok: true };
}
