import { NextRequest, NextResponse } from "next/server";
import { requireSponsorAdmin } from "@/lib/admin/require-admin";
import { createServiceSupabase } from "@/lib/billing/entitlements";
import {
  LOGO_MAX_BYTES,
  validateHouseLogoBytes,
  validateHouseLogoFile,
} from "@/lib/house-promotions/validation";
import { sniffImageKind } from "@/lib/sponsors/validation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function publicBucket() {
  return (
    process.env.SPONSOR_STORAGE_BUCKET_PUBLIC || "sponsor-logos-public"
  );
}

export async function POST(req: NextRequest) {
  const admin = await requireSponsorAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart form" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file required" }, { status: 400 });
  }

  const metaErr = validateHouseLogoFile({
    type: file.type,
    size: file.size,
    name: file.name,
  });
  if (metaErr) {
    return NextResponse.json({ error: metaErr }, { status: 400 });
  }
  if (file.size > LOGO_MAX_BYTES) {
    return NextResponse.json({ error: "Logo must be under 2 MB" }, { status: 400 });
  }

  const buf = new Uint8Array(await file.arrayBuffer());
  const contentErr = validateHouseLogoBytes(buf);
  if (contentErr) {
    return NextResponse.json({ error: contentErr }, { status: 400 });
  }

  const kind = sniffImageKind(buf) || file.type;
  const ext =
    kind === "image/png" ? "png" : kind === "image/webp" ? "webp" : "jpg";
  const path = `house/${admin.id}/${crypto.randomUUID()}.${ext}`;

  const supabase = createServiceSupabase();
  const { error } = await supabase.storage.from(publicBucket()).upload(path, buf, {
    contentType: kind,
    upsert: false,
  });
  if (error) {
    return NextResponse.json(
      { error: "Storage upload failed", detail: error.message },
      { status: 502 }
    );
  }

  const { data } = supabase.storage.from(publicBucket()).getPublicUrl(path);
  return NextResponse.json({
    logoPath: path,
    logoPublicUrl: data.publicUrl,
    contentType: kind,
  });
}
