import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServiceSupabase } from "@/lib/billing/entitlements";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PRIVATE_BUCKET =
  process.env.SPONSOR_STORAGE_BUCKET_PRIVATE || "sponsor-logos-private";
const PUBLIC_BUCKET =
  process.env.SPONSOR_STORAGE_BUCKET_PUBLIC || "sponsor-logos-public";

function isAdminEmail(email: string | undefined | null) {
  if (!email) return false;
  const allow = (process.env.SPONSOR_ADMIN_EMAILS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return allow.includes(email.toLowerCase());
}

/** Protected diagnostic — admin only. Never returns secret values. */
export async function GET() {
  try {
    const auth = createRouteHandlerClient({ cookies });
    const {
      data: { session },
    } = await auth.auth.getSession();

    if (!session?.user || !isAdminEmail(session.user.email)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const hasUrl = Boolean(url) && !url.includes("YOUR_PROJECT");
    const hasService = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

    if (!hasUrl || !hasService) {
      return NextResponse.json({
        ok: false,
        message:
          "Storage setup incomplete. Configure NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
        checks: {
          supabaseUrlConfigured: hasUrl,
          serviceRoleConfigured: hasService,
        },
      });
    }

    const db = createServiceSupabase();
    const { data: buckets, error } = await db.storage.listBuckets();
    if (error) {
      return NextResponse.json({
        ok: false,
        message:
          "Storage setup incomplete. Apply the sponsorship storage migration to your connected Supabase project.",
        checks: { listBuckets: false, error: error.message },
      });
    }

    const priv = buckets?.find((b) => b.id === PRIVATE_BUCKET || b.name === PRIVATE_BUCKET);
    const pub = buckets?.find((b) => b.id === PUBLIC_BUCKET || b.name === PUBLIC_BUCKET);

    const checks = {
      supabaseUrlConfigured: true,
      serviceRoleConfigured: true,
      privateBucketExists: Boolean(priv),
      publicBucketExists: Boolean(pub),
      privateBucketIsPrivate: priv ? priv.public === false : false,
      publicBucketIsPublic: pub ? pub.public === true : false,
      privateFileSizeLimitOk: priv
        ? Number(priv.file_size_limit || 0) === 2097152 ||
          Number(priv.file_size_limit || 0) === 0
        : false,
      publicFileSizeLimitOk: pub
        ? Number(pub.file_size_limit || 0) === 2097152 ||
          Number(pub.file_size_limit || 0) === 0
        : false,
    };

    const ok =
      checks.privateBucketExists &&
      checks.publicBucketExists &&
      checks.privateBucketIsPrivate &&
      checks.publicBucketIsPublic;

    return NextResponse.json({
      ok,
      message: ok
        ? "Sponsor storage buckets are configured."
        : "Storage setup incomplete. Apply the sponsorship storage migration to your connected Supabase project.",
      buckets: { private: PRIVATE_BUCKET, public: PUBLIC_BUCKET },
      checks,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Health check failed",
      },
      { status: 500 }
    );
  }
}
