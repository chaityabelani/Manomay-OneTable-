import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { listOrders, listProducts } from "@/lib/data-service";
import {
  cancelCustomerOrder,
  getUserProfile,
  getWishlistProductIds,
  listReviews,
  submitProductReview,
  toggleWishlistItem,
  updateUserProfile,
} from "@/lib/portal-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireRole(["customer"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const q = req.nextUrl.searchParams.get("q")?.toLowerCase().trim() || "";
  const statusFilter = req.nextUrl.searchParams.get("status") || "all";

  const [profile, orders, products, wishlistIds, allReviews] = await Promise.all([
    getUserProfile(auth.session.userId, { name: auth.session.name }),
    listOrders({ parkId: "all", userId: auth.session.userId, forceFresh: true }),
    listProducts({ parkId: "all", includeUnavailable: true }),
    getWishlistProductIds(auth.session.userId),
    listReviews(false),
  ]);

  const reviews = allReviews.filter((r) => r.userId === auth.session.userId);

  const filteredOrders = orders.filter((ord) => {
    if (statusFilter !== "all" && ord.status !== statusFilter) return false;
    if (q) {
      const hay = `${ord.kotCode} ${ord.receiptCode} ${ord.shopName} ${ord.items
        .map((i) => i.name)
        .join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));

  return NextResponse.json({
    profile,
    orders: filteredOrders,
    wishlistProducts,
    wishlistIds,
    reviews,
    allProducts: products,
  });
}

const ActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_profile"),
    name: z.string().min(1),
    phone: z.string().optional(),
    savedAddress: z.string().optional(),
    dietaryPreference: z.enum(["all", "veg", "jain"]).optional(),
  }),
  z.object({
    action: z.literal("toggle_wishlist"),
    productId: z.string().min(1),
  }),
  z.object({
    action: z.literal("cancel_order"),
    orderId: z.string().min(1),
  }),
  z.object({
    action: z.literal("review_product"),
    productId: z.string().min(1),
    productName: z.string().min(1),
    shopId: z.string().min(1),
    orderId: z.string().optional(),
    rating: z.number().int().min(1).max(5),
    comment: z.string().min(2).max(400),
  }),
]);

export async function POST(req: NextRequest) {
  const auth = await requireRole(["customer"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const parsed = ActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (data.action === "update_profile") {
      const profile = await updateUserProfile(
        auth.session.userId,
        {
          name: data.name,
          phone: data.phone,
          savedAddress: data.savedAddress,
          dietaryPreference: data.dietaryPreference,
        },
        { name: auth.session.name }
      );
      return NextResponse.json({ profile });
    }

    if (data.action === "toggle_wishlist") {
      const wishlistIds = await toggleWishlistItem(auth.session.userId, data.productId);
      return NextResponse.json({ wishlistIds });
    }

    if (data.action === "cancel_order") {
      const res = await cancelCustomerOrder(data.orderId, auth.session.userId);
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: 400 });
      }
      return NextResponse.json({ order: res.order });
    }

    if (data.action === "review_product") {
      const review = await submitProductReview({
        userId: auth.session.userId,
        userName: auth.session.name,
        productId: data.productId,
        productName: data.productName,
        shopId: data.shopId,
        orderId: data.orderId,
        rating: data.rating,
        comment: data.comment,
      });
      return NextResponse.json({ review }, { status: 201 });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    console.error("[POST /api/dashboard]", err);
    return NextResponse.json({ error: "Dashboard operation failed" }, { status: 500 });
  }
}
