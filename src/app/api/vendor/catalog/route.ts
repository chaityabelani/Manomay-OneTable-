import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import {
  assignShopToFoodPark,
  getProductById,
  listFoodParks,
  listProducts,
  listShops,
  resolveShopForSession,
  setShopRushOffset,
  toggleProductAvailability,
  toggleProductVeg,
  updateShopProfile,
} from "@/lib/data-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireRole(["vendor", "super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  // Strict vendor tenant isolation: vendors only see their own stall
  if (auth.session.role === "vendor" && !auth.session.shopId) {
    return NextResponse.json(
      { error: "Vendor stall profile not configured" },
      { status: 400 }
    );
  }
  const requestedShopId = req.nextUrl.searchParams.get("shopId") || undefined;
  const tenantShopId =
    auth.session.role === "vendor"
      ? auth.session.shopId
      : requestedShopId === "all"
        ? undefined
        : requestedShopId;

  const [shops, products, parks] = await Promise.all([
    tenantShopId && auth.session.role === "vendor"
      ? listShops("all", true).then((all) =>
          all.find((s) => s.id === tenantShopId)
            ? [all.find((s) => s.id === tenantShopId)!]
            : resolveShopForSession({ ...auth.session, shopId: tenantShopId }).then(
                (s) => (s ? [s] : [])
              )
        )
      : listShops("all", true),
    listProducts({ shopId: tenantShopId, includeUnavailable: true, forceFresh: true }),
    listFoodParks(),
  ]);

  return NextResponse.json({ shops, products, parks });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(["vendor", "super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (auth.session.role === "vendor" && !auth.session.shopId) {
    return NextResponse.json(
      { error: "Vendor stall profile not configured" },
      { status: 400 }
    );
  }
  const vendorShopId =
    auth.session.role === "vendor" ? auth.session.shopId : undefined;

  try {
    const body = await req.json();

    if (body.action === "toggle_86" && body.productId) {
      if (vendorShopId) {
        const prod = await getProductById(body.productId);
        if (prod && prod.shopId !== vendorShopId) {
          return NextResponse.json({ error: "Forbidden: cross-vendor edit" }, { status: 403 });
        }
      }
      const updated = await toggleProductAvailability(
        body.productId,
        Boolean(body.isAvailable)
      );
      if (!updated) {
        return NextResponse.json({ error: "Dish not found" }, { status: 404 });
      }
      return NextResponse.json({ ok: true, product: updated });
    }

    if (body.action === "toggle_veg" && body.productId) {
      if (vendorShopId) {
        const prod = await getProductById(body.productId);
        if (prod && prod.shopId !== vendorShopId) {
          return NextResponse.json({ error: "Forbidden: cross-vendor edit" }, { status: 403 });
        }
      }
      const updated = await toggleProductVeg(body.productId, Boolean(body.isVeg));
      if (!updated) {
        return NextResponse.json({ error: "Dish not found" }, { status: 404 });
      }
      return NextResponse.json({ ok: true, product: updated });
    }

    if (body.action === "set_rush" && (vendorShopId || body.shopId)) {
      const targetShopId = vendorShopId || String(body.shopId);
      const updated = await setShopRushOffset(
        targetShopId,
        Number(body.rushMinutesOffset ?? 0)
      );
      if (!updated) {
        return NextResponse.json({ error: "Vendor stall not found" }, { status: 404 });
      }
      return NextResponse.json({ ok: true, shop: updated });
    }

    if (body.action === "set_park" && (vendorShopId || body.shopId) && body.parkId) {
      const targetShopId = vendorShopId || String(body.shopId);
      const moved = await assignShopToFoodPark(targetShopId, String(body.parkId));
      if (!moved) {
        return NextResponse.json(
          { error: "Stall or target Food Park not found" },
          { status: 404 }
        );
      }
      return NextResponse.json({ ok: true, shop: moved.shop, park: moved.park });
    }

    if (body.action === "update_profile" && (vendorShopId || body.shopId)) {
      const targetShopId = vendorShopId || String(body.shopId);
      let updated = await updateShopProfile(targetShopId, {
        name: typeof body.name === "string" ? body.name : undefined,
        cuisine: typeof body.cuisine === "string" ? body.cuisine : undefined,
        tagline: typeof body.tagline === "string" ? body.tagline : undefined,
        bio: typeof body.bio === "string" ? body.bio : undefined,
        slug: typeof body.slug === "string" ? body.slug : undefined,
        isOpen: typeof body.isOpen === "boolean" ? body.isOpen : undefined,
        isVegOnly: typeof body.isVegOnly === "boolean" ? body.isVegOnly : undefined,
      });
      if (!updated) {
        return NextResponse.json({ error: "Vendor stall not found" }, { status: 404 });
      }
      if (typeof body.parkId === "string" && body.parkId.trim()) {
        const moved = await assignShopToFoodPark(targetShopId, body.parkId.trim());
        if (moved) {
          updated = moved.shop;
        }
      }
      return NextResponse.json({ ok: true, shop: updated });
    }

    return NextResponse.json({ error: "Unsupported catalog action" }, { status: 400 });
  } catch (err) {
    console.error("[PATCH /api/vendor/catalog]", err);
    return NextResponse.json({ error: "Failed to update catalog" }, { status: 500 });
  }
}
