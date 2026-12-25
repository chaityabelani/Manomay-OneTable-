import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { getFoodPark, listOrders, listProducts, listShops } from "@/lib/data-service";
import {
  addParkTables,
  getPlatformSettings,
  listAllUsers,
  listAuditLogs,
  listParkTables,
  listPayoutRequests,
  listReviews,
  moderateReview,
  removeParkTable,
  toggleUserBan,
  updatePlatformSettings,
  updateVendorVerification,
} from "@/lib/portal-service";
import { buildSignedTableQrLinks } from "@/lib/table-session";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireRole(["super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const [park, shops, products, users, orders, reviews, payouts, settings, auditLogs, tables] =
    await Promise.all([
      getFoodPark(),
      listShops(),
      listProducts({ includeUnavailable: true }),
      listAllUsers(),
      listOrders(),
      listReviews(true),
      listPayoutRequests("all"),
      getPlatformSettings(),
      listAuditLogs(),
      listParkTables(),
    ]);

  return NextResponse.json({
    park,
    shops,
    products,
    users,
    orders,
    reviews,
    payouts,
    settings,
    auditLogs,
    tables,
    signedTableLinks: buildSignedTableQrLinks(park.id, tables),
  });
}

const AdminActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("verify_vendor"),
    shopId: z.string().min(1),
    status: z.enum(["pending_review", "verified", "rejected", "suspended"]),
  }),
  z.object({
    action: z.literal("toggle_ban"),
    userId: z.string().min(1),
    isBanned: z.boolean(),
  }),
  z.object({
    action: z.literal("moderate_review"),
    reviewId: z.string().min(1),
    decision: z.enum(["approve", "hide"]),
  }),
  z.object({
    action: z.literal("update_settings"),
    platformFeePct: z.number().min(0).max(25).optional(),
    loyaltyPointsPer100Inr: z.number().int().min(0).max(100).optional(),
    maintenanceMode: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("add_table"),
    tableInput: z.string().optional(),
    batchCount: z.number().int().min(1).max(50).optional(),
  }),
  z.object({
    action: z.literal("remove_table"),
    tableCode: z.string().min(1),
  }),
]);

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(["super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const parsed = AdminActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid admin command" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  if (data.action === "verify_vendor") {
    const shop = await updateVendorVerification(
      data.shopId,
      data.status,
      auth.session.name
    );
    return NextResponse.json({ shop });
  }

  if (data.action === "toggle_ban") {
    await toggleUserBan(data.userId, data.isBanned, auth.session.name);
    return NextResponse.json({ ok: true });
  }

  if (data.action === "moderate_review") {
    await moderateReview(data.reviewId, data.decision, auth.session.name);
    return NextResponse.json({ ok: true });
  }

  if (data.action === "update_settings") {
    const settings = await updatePlatformSettings(
      {
        platformFeePct: data.platformFeePct,
        loyaltyPointsPer100Inr: data.loyaltyPointsPer100Inr,
        maintenanceMode: data.maintenanceMode,
      },
      auth.session.name
    );
    return NextResponse.json({ settings });
  }

  if (data.action === "add_table") {
    const [tables, park] = await Promise.all([
      addParkTables(
        { tableInput: data.tableInput, batchCount: data.batchCount },
        auth.session.name
      ),
      getFoodPark(),
    ]);
    return NextResponse.json({
      tables,
      signedTableLinks: buildSignedTableQrLinks(park.id, tables),
    });
  }

  if (data.action === "remove_table") {
    const [tables, park] = await Promise.all([
      removeParkTable(data.tableCode, auth.session.name),
      getFoodPark(),
    ]);
    return NextResponse.json({
      tables,
      signedTableLinks: buildSignedTableQrLinks(park.id, tables),
    });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
