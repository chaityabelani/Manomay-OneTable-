import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { resolveSupabaseAuthConfig } from "@/lib/supabase-auth";
import { DISH_IMAGES_BUCKET, ensureStorageBucket } from "@/lib/supabase-state";

export const dynamic = "force-dynamic";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_STORAGE_BYTES = 4 * 1024 * 1024;
const MAX_INLINE_BYTES = 1.5 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const auth = await requireRole(["vendor", "super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Image file is required." },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only JPG, PNG, or WEBP images are supported." },
        { status: 400 }
      );
    }

    if (file.size > MAX_STORAGE_BYTES) {
      return NextResponse.json(
        { error: "Image exceeds 4 MB maximum size." },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const sbConfig = resolveSupabaseAuthConfig();

    if (sbConfig) {
      const bucketOk = await ensureStorageBucket(DISH_IMAGES_BUCKET, true);
      if (bucketOk) {
        const ext = file.type.split("/")[1] || "jpg";
        const objectPath = `${auth.session.shopId || "shared"}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
        const uploadRes = await fetch(
          `${sbConfig.url}/storage/v1/object/${DISH_IMAGES_BUCKET}/${objectPath}`,
          {
            method: "POST",
            headers: {
              apikey: sbConfig.serviceKey,
              Authorization: `Bearer ${sbConfig.serviceKey}`,
              "Content-Type": file.type,
              "x-upsert": "true",
            },
            body: bytes,
          }
        );

        if (uploadRes.ok) {
          const imageUrl = `${sbConfig.url}/storage/v1/object/public/${DISH_IMAGES_BUCKET}/${objectPath}`;
          return NextResponse.json(
            { imageUrl, storage: "supabase" },
            { status: 201 }
          );
        }
      }
    }

    // Inline Data-URI fallback when Storage upload isn't available
    if (file.size > MAX_INLINE_BYTES) {
      return NextResponse.json(
        { error: "Keep image under 1.5 MB." },
        { status: 400 }
      );
    }
    const base64 = Buffer.from(bytes).toString("base64");
    const imageUrl = `data:${file.type};base64,${base64}`;
    return NextResponse.json({ imageUrl, storage: "inline" }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/vendor/upload]", err);
    return NextResponse.json(
      { error: "Failed to process dish image upload." },
      { status: 500 }
    );
  }
}
