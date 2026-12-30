import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import {
  createSplitOrderGroup,
  ensureSupabasePool,
  getFoodPark,
  getOrderById,
  getOrderGroupWithOrders,
  listOrders,
  listRecentNotifications,
  updateOrderStatus,
} from "@/lib/data-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const groupId = searchParams.get("groupId");
  const tableNumber = searchParams.get("table") || undefined;
  const parkId = searchParams.get("parkId") || undefined;
  const scope = searchParams.get("scope") || undefined;

  // TV Board (?parkId=), Live KOT (?table= or ?groupId=), or explicit customer scope must prefer customer cookie
  const isCustomerQuery = Boolean(
    tableNumber || groupId || parkId || scope === "customer"
  );
  const auth = await requireRole(
    isCustomerQuery
      ? ["customer", "super-admin", "vendor"]
      : ["vendor", "super-admin", "customer"]
  );
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  // Strict tenant isolation: Vendors can ONLY read their own stall's orders
  if (auth.session.role === "vendor" && !auth.session.shopId) {
    return NextResponse.json(
      { error: "Vendor stall profile not configured" },
      { status: 400 }
    );
  }
  const shopId =
    auth.session.role === "vendor"
      ? auth.session.shopId
      : searchParams.get("shopId") || undefined;

  const isBoardQuery =
    searchParams.get("board") === "1" ||
    (Boolean(parkId) && !tableNumber && !groupId);

  if (groupId) {
    if (auth.session.role !== "customer") {
      return NextResponse.json(
        { error: "Live KOT receipts are visible to customers only." },
        { status: 403 }
      );
    }
    const group = await getOrderGroupWithOrders(groupId, true);
    if (!group) {
      return NextResponse.json({ error: "Order group not found" }, { status: 404 });
    }
    if (!group.userId || group.userId !== auth.session.userId) {
      return NextResponse.json(
        { error: "Forbidden: this order receipt belongs to another user." },
        { status: 403 }
      );
    }
    return NextResponse.json(
      { group },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  }

  // Live KOT / personal customer order checks are strictly isolated per userId;
  // only the Hall TV Token Board shows park-wide token status screens.
  const scopedUserId =
    auth.session.role === "customer" && !isBoardQuery
      ? auth.session.userId
      : undefined;

  const [orders, notifications, pool, park] = await Promise.all([
    listOrders({
      parkId,
      shopId,
      tableNumber,
      userId: scopedUserId,
      forceFresh: true,
    }),
    listRecentNotifications(tableNumber, parkId, true, scopedUserId),
    ensureSupabasePool(),
    getFoodPark(parkId, true),
  ]);

  return NextResponse.json(
    {
      orders,
      notifications,
      parkName: park.name,
      tvBoardEnabled: park.tvBoardEnabled !== false,
      mode: pool ? "supabase-postgres" : "demo-memory",
    },
    { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
  );
}

const PatchStatusSchema = z.object({
  orderId: z.string().min(1),
  status: z.enum(["placed", "preparing", "ready", "delivered"]),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(["vendor", "super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await req.json();
    const parsed = PatchStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid status update" },
        { status: 400 }
      );
    }

    if (auth.session.role === "vendor") {
      const targetOrder = await getOrderById(parsed.data.orderId);
      if (targetOrder && auth.session.shopId && targetOrder.shopId !== auth.session.shopId) {
        return NextResponse.json(
          { error: "Forbidden: cannot modify another vendor's order" },
          { status: 403 }
        );
      }
    }

    const [updated, pool] = await Promise.all([
      updateOrderStatus(parsed.data.orderId, parsed.data.status),
      ensureSupabasePool(),
    ]);
    if (!updated) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json({
      order: updated,
      mode: pool ? "supabase-postgres" : "demo-memory",
    });
  } catch (err) {
    console.error("[PATCH /api/orders]", err);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(["customer", "super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await req.json();
    const group = await createSplitOrderGroup({
      parkId: body.parkId,
      tableNumber: body.tableNumber,
      sessionId: body.sessionId,
      userId: auth.session.userId,
      pickupMode: body.pickupMode || "together",
      settlementMode: body.settlementMode || "single_host",
      items: body.items || [],
      paymentId: body.paymentId,
      markPaid: true,
    });
    return NextResponse.json({ group }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/orders]", err);
    const message =
      err instanceof Error && err.message ? err.message : "Failed to create order";
    const status = message.startsWith("Order blocked:") ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
