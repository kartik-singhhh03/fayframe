import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServiceSupabase } from "@/lib/billing/entitlements";
import { rateLimit } from "@/lib/billing/rate-limit";
import {
  sanitizeSvgMarkup,
  sniffImageKind,
  validateLogoFile,
} from "@/lib/sponsors/validation";
import { randomUUID } from "crypto";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PRIVATE_BUCKET =
  process.env.SPONSOR_STORAGE_BUCKET_PRIVATE || "sponsor-logos-private";

export async function POST(req: Request) {
  try {
    const supabaseAuth = createRouteHandlerClient({ cookies });
    const {
      data: { session },
    } = await supabaseAuth.auth.getSession();

    const ip = req.headers.get("x-forwarded-for") || "anon";
    const limited = rateLimit({
      key: `sponsor-logo:${session?.user?.id || ip}`,
      limit: 20,
      windowMs: 60_000,
    });
    if (!limited.ok) {
      return NextResponse.json({ error: "Too many uploads" }, { status: 429 });
    }

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing file" }, { status: 400 });
    }

    const metaErr = validateLogoFile({
      type: file.type,
      size: file.size,
      name: file.name,
    });
    if (metaErr) return NextResponse.json({ error: metaErr }, { status: 400 });

    const buf = new Uint8Array(await file.arrayBuffer());
    const sniffed = sniffImageKind(buf);
    if (!sniffed) {
      return NextResponse.json(
        { error: "Could not verify image contents" },
        { status: 400 }
      );
    }
    if (
      sniffed !== file.type &&
      !(file.type === "image/svg+xml" && sniffed === "image/svg+xml")
    ) {
      if (!(sniffed === "image/jpeg" && file.type === "image/jpg")) {
        if (sniffed !== file.type) {
          return NextResponse.json(
            { error: "File content does not match declared type" },
            { status: 400 }
          );
        }
      }
    }

    let uploadBody: Buffer = Buffer.from(buf);
    let contentType = sniffed;
    let ext = "png";
    if (sniffed === "image/jpeg") ext = "jpg";
    else if (sniffed === "image/webp") ext = "webp";
    else if (sniffed === "image/svg+xml") {
      const text = new TextDecoder().decode(buf);
      const clean = sanitizeSvgMarkup(text);
      if (!clean) {
        return NextResponse.json(
          { error: "SVG failed safety checks — use PNG or WebP" },
          { status: 400 }
        );
      }
      uploadBody = Buffer.from(clean, "utf8");
      contentType = "image/svg+xml";
      ext = "svg";
    }

    const folder = session?.user?.id || `guest/${randomUUID()}`;
    const path = `${folder}/${randomUUID()}.${ext}`;
    const db = createServiceSupabase();
    const { error } = await db.storage.from(PRIVATE_BUCKET).upload(path, uploadBody, {
      contentType,
      upsert: false,
    });
    if (error) {
      return NextResponse.json(
        {
          error: `Upload failed: ${error.message}. Create bucket “${PRIVATE_BUCKET}” in Supabase Storage.`,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({ path, contentType });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Upload failed" },
      { status: 500 }
    );
  }
}
