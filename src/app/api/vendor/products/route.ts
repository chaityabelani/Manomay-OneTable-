import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { getProductById } from "@/lib/data-service";
import {
  createVendorProduct,
  deleteVendorProduct,
  updateVendorProduct,
} from "@/lib/portal-service";

export const dynamic = "force-dynamic";

const CreateProductSchema = z.object({
  shopId: z.string().optional(),
  name: z.string().min(1),
  description: z.string().optional(),
  category: z.string().min(1),
  price: z.number().positive(),
  stockCount: z.number().int().nonnegative().optional(),
  isVeg: z.boolean(),
  estimatedPrepMinutes: z.number().int().min(1).max(60).optional(),
  imageUrl: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireRole(["vendor"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const parsed = CreateProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid product payload" },
      { status: 400 }
    );
  }

  // Always enforce session shopId
  const shopId = auth.session.shopId;
  if (!shopId) {
    return NextResponse.json(
      { error: "Vendor stall profile not configured" },
      { status: 400 }
    );
  }
  const product = await createVendorProduct({
    ...parsed.data,
    shopId,
  });
  return NextResponse.json({ product }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(["vendor"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  if (!body.id) {
    return NextResponse.json({ error: "Missing product id" }, { status: 400 });
  }

  const existing = await getProductById(String(body.id));
  if (!existing) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }
  if (auth.session.shopId && existing.shopId !== auth.session.shopId) {
    return NextResponse.json({ error: "Forbidden: cross-vendor edit" }, { status: 403 });
  }

  const updated = await updateVendorProduct(String(body.id), {
    name: body.name,
    price: typeof body.price === "number" ? body.price : undefined,
    stockCount: typeof body.stockCount === "number" ? body.stockCount : undefined,
    category: body.category,
    isVeg: typeof body.isVeg === "boolean" ? body.isVeg : undefined,
    isAvailable: typeof body.isAvailable === "boolean" ? body.isAvailable : undefined,
    imageUrl: typeof body.imageUrl === "string" ? body.imageUrl : undefined,
  });

  if (!updated) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }
  return NextResponse.json({ product: updated });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireRole(["vendor"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing product id" }, { status: 400 });
  }

  const existing = await getProductById(id);
  if (existing && auth.session.shopId && existing.shopId !== auth.session.shopId) {
    return NextResponse.json({ error: "Forbidden: cross-vendor delete" }, { status: 403 });
  }

  const ok = await deleteVendorProduct(id);
  return NextResponse.json({ ok });
}

const BulkSchema = z.object({
  shopId: z.string().optional(),
  rows: z.array(
    z.object({
      name: z.string().min(1),
      category: z.string().min(1),
      price: z.number().positive(),
      stockCount: z.number().int().nonnegative().default(50),
      isVeg: z.boolean().default(true),
    })
  ),
});

export async function PUT(req: NextRequest) {
  const auth = await requireRole(["vendor"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const parsed = BulkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid bulk CSV rows" },
      { status: 400 }
    );
  }

  const shopId = auth.session.shopId;
  if (!shopId) {
    return NextResponse.json(
      { error: "Vendor stall profile not configured" },
      { status: 400 }
    );
  }
  const created = [];
  for (const row of parsed.data.rows) {
    created.push(
      await createVendorProduct({
        shopId,
        ...row,
      })
    );
  }
  return NextResponse.json({ count: created.length, products: created });
}
