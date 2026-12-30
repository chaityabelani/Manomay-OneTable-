import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { publishVerifiedProducts } from "@/lib/data-service";
import { scanMenuImage } from "@/lib/gemini-menu";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await requireRole(["vendor", "super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const contentType = req.headers.get("content-type") || "";
    let imageBase64: string | undefined;
    let mimeType: string | undefined;
    let rawMenuText: string | undefined;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      const text = formData.get("menuText");
      if (typeof text === "string" && text.trim()) {
        rawMenuText = text.trim();
      }
      if (file instanceof File && file.size > 0) {
        const buffer = Buffer.from(await file.arrayBuffer());
        imageBase64 = buffer.toString("base64");
        mimeType = file.type || "image/jpeg";
      }
    } else {
      const body = await req.json();
      imageBase64 = body.imageBase64;
      mimeType = body.mimeType;
      rawMenuText = body.rawMenuText;
    }

    const result = await scanMenuImage({ imageBase64, mimeType, rawMenuText });
    return NextResponse.json(result);
  } catch (err) {
    console.error("[POST /api/scan-menu]", err);
    return NextResponse.json({ error: "Menu scan failed" }, { status: 500 });
  }
}

const PublishSchema = z.object({
  shopId: z.string().min(1),
  dishes: z
    .array(
      z.object({
        name: z.string().min(1),
        description: z.string().optional(),
        category: z.string().min(1),
        price: z.number().nonnegative(),
        isVeg: z.boolean(),
        isAvailable: z.boolean().default(true),
        estimatedPrepMinutes: z.number().int().min(1).max(60).default(10),
        spiceLevel: z.enum(["mild", "medium", "spicy"]).optional(),
        isJainAvailable: z.boolean().optional(),
        modifiers: z
          .array(
            z.object({
              name: z.string(),
              options: z.array(z.string()),
            })
          )
          .optional(),
      })
    )
    .min(1),
});

export async function PUT(req: NextRequest) {
  const auth = await requireRole(["vendor", "super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await req.json();
    const parsed = PublishSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid menu batch" },
        { status: 400 }
      );
    }

    if (auth.session.role === "vendor") {
      if (!auth.session.shopId) {
        return NextResponse.json(
          { error: "Vendor stall profile not configured" },
          { status: 400 }
        );
      }
      if (parsed.data.shopId !== auth.session.shopId) {
        return NextResponse.json(
          { error: "Forbidden: cannot publish menu items to another vendor's stall." },
          { status: 403 }
        );
      }
    }

    const targetShopId =
      auth.session.role === "vendor"
        ? auth.session.shopId!
        : parsed.data.shopId;

    const created = await publishVerifiedProducts(targetShopId, parsed.data.dishes);
    return NextResponse.json({ publishedCount: created.length, products: created });
  } catch (err) {
    console.error("[PUT /api/scan-menu]", err);
    return NextResponse.json({ error: "Publish failed" }, { status: 500 });
  }
}
