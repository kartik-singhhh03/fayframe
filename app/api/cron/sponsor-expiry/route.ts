import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Compatibility alias — Hobby cron uses /api/cron/housekeeping daily.
 * Kept so manual callers still hit the same secured housekeeping path.
 */
export async function GET(req: NextRequest) {
  const { GET: housekeeping } = await import("../housekeeping/route");
  return housekeeping(req);
}
