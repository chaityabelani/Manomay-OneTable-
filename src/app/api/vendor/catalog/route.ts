import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import {
  listProducts,
  listShops,
  setShopRushOffset,
  toggleProductAvailability,
  toggleProductVeg,
} from "@/lib/data-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireRole(["vendor", "super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const shopId = req.nextUrl.searchParams.get("shopId") || undefined;
  const [shops, products] = await Promise.all([
    listShops(),
    listProducts({ shopId: shopId === "all" ? undefined : shopId, includeUnavailable: true }),
  ]);
  return NextResponse.json({ shops, products });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(["vendor", "super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await req.json();
    if (body.action === "toggle_86" && body.productId) {
      const updated = await toggleProductAvailability(
        body.productId,
        Boolean(body.isAvailable)
      );
      return NextResponse.json({ product: updated });
    }
    if (body.action === "toggle_veg" && body.productId) {
      const updated = await toggleProductVeg(body.productId, Boolean(body.isVeg));
      return NextResponse.json({ product: updated });
    }
    if (body.action === "set_rush" && body.shopId) {
      const updated = await setShopRushOffset(
        body.shopId,
        Number(body.rushMinutesOffset ?? 0)
      );
      return NextResponse.json({ shop: updated });
    }
    return NextResponse.json({ error: "Unsupported catalog action" }, { status: 400 });
  } catch (err) {
    console.error("[PATCH /api/vendor/catalog]", err);
    return NextResponse.json({ error: "Failed to update catalog" }, { status: 500 });
  }
}
