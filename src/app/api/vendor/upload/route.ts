import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";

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
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

    if (supabaseUrl && serviceKey) {
      const ext = file.type.split("/")[1] || "jpg";
      const objectPath = `${auth.session.shopId || "shared"}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
      const uploadRes = await fetch(
        `${supabaseUrl}/storage/v1/object/dish-images/${objectPath}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${serviceKey}`,
            "Content-Type": file.type,
            "x-upsert": "true",
          },
          body: bytes,
        }
      );

      if (uploadRes.ok) {
        const imageUrl = `${supabaseUrl}/storage/v1/object/public/dish-images/${objectPath}`;
        return NextResponse.json({ imageUrl, storage: "supabase" }, { status: 201 });
      }
    }

    // Inline Data-URI fallback when Supabase Storage bucket/keys are not provisioned
    if (file.size > MAX_INLINE_BYTES) {
      return NextResponse.json(
        { error: "Keep image under 1.5 MB when Storage bucket is not configured." },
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
