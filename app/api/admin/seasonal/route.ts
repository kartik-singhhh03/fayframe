import { NextResponse } from "next/server";
import { requireSponsorAdmin } from "@/lib/admin/require-admin";
import {
  getSeasonalThemeConfig,
  setSeasonalThemeConfig,
} from "@/lib/sponsors/seasonal-service";
import {
  parseSeasonalThemeConfig,
  resolveActiveSeasonalTheme,
} from "@/lib/sponsors/seasonal-theme";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const admin = await requireSponsorAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const config = await getSeasonalThemeConfig();
  return NextResponse.json({
    config,
    activeTheme: resolveActiveSeasonalTheme(config),
  });
}

export async function POST(req: Request) {
  const admin = await requireSponsorAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const config = parseSeasonalThemeConfig(
    body && typeof body === "object" && "config" in body
      ? (body as { config: unknown }).config
      : body
  );
  try {
    const saved = await setSeasonalThemeConfig(config, {
      id: admin.id,
      email: admin.email,
    });
    return NextResponse.json({
      config: saved,
      activeTheme: resolveActiveSeasonalTheme(saved),
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Save failed" },
      { status: 500 }
    );
  }
}
