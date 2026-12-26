import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import {
  assignShopToFoodPark,
  getFoodPark,
  getShopById,
  listFoodParks,
  listOrders,
  listProducts,
  listShops,
} from "@/lib/data-service";
import {
  addParkTables,
  appendAuditLog,
  createFoodPark,
  createParkAdmin,
  deleteFoodPark,
  getPlatformSettings,
  listAllUsers,
  listAuditLogs,
  listParkAdmins,
  listParkTables,
  listPayoutRequests,
  listReviews,
  moderateReview,
  removeParkTable,
  toggleParkAdminActive,
  toggleParkTvBoard,
  toggleUserBan,
  updateFoodPark,
  updatePlatformSettings,
  updateVendorVerification,
} from "@/lib/portal-service";
import { DEFAULT_PARK_ID } from "@/lib/seed";
import { buildSignedTableQrLinks } from "@/lib/table-session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireRole(["super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const isOwner = Boolean(auth.session.isOwner);
  const allParks = await listFoodParks();
  const requestedParkId = req.nextUrl.searchParams.get("parkId") || undefined;
  const targetParkId = isOwner
    ? allParks.find((p) => p.id === requestedParkId)?.id ||
      allParks[0]?.id ||
      DEFAULT_PARK_ID
    : auth.session.assignedParkId || DEFAULT_PARK_ID;

  const [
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
    parkAdmins,
  ] = await Promise.all([
    getFoodPark(targetParkId),
    listShops(targetParkId),
    listProducts({ parkId: targetParkId, includeUnavailable: true }),
    isOwner ? listAllUsers() : Promise.resolve([]),
    listOrders({ parkId: targetParkId }),
    listReviews(true),
    isOwner ? listPayoutRequests("all") : Promise.resolve([]),
    getPlatformSettings(),
    listAuditLogs(),
    listParkTables(targetParkId),
    isOwner ? listParkAdmins() : Promise.resolve([]),
  ]);

  const scopedReviews = reviews.filter((r) => !r.parkId || r.parkId === targetParkId);
  const scopedAuditLogs = isOwner
    ? auditLogs
    : auditLogs.filter(
        (l) => l.targetId.includes(targetParkId) || l.actorName === auth.session.name
      );

  return NextResponse.json({
    isOwner,
    assignedParkId: auth.session.assignedParkId ?? null,
    park,
    parks: isOwner ? allParks : [park],
    parkAdmins,
    shops,
    products,
    users,
    orders,
    reviews: scopedReviews,
    payouts,
    settings,
    auditLogs: scopedAuditLogs,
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
    action: z.literal("assign_vendor_park"),
    shopId: z.string().min(1),
    parkId: z.string().min(1),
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
    parkId: z.string().optional(),
    tableInput: z.string().optional(),
    batchCount: z.number().int().min(1).max(50).optional(),
  }),
  z.object({
    action: z.literal("remove_table"),
    parkId: z.string().optional(),
    tableCode: z.string().min(1),
  }),
  z.object({
    action: z.literal("create_park"),
    name: z.string().min(2).max(100),
    city: z.string().min(2).max(60),
    address: z.string().min(3).max(200),
    gstNumber: z.string().optional(),
    platformFeePct: z.number().min(0).max(25).optional(),
  }),
  z.object({
    action: z.literal("update_park"),
    parkId: z.string().min(1),
    name: z.string().min(2).max(100),
    city: z.string().min(2).max(60).optional(),
    address: z.string().min(3).max(200).optional(),
  }),
  z.object({
    action: z.literal("delete_park"),
    parkId: z.string().min(1),
  }),
  z.object({
    action: z.literal("create_park_admin"),
    name: z.string().min(2).max(80),
    email: z.string().trim().email(),
    password: z
      .string()
      .min(6, "Password must be at least 6 characters for Supabase Auth.")
      .max(80),
    mfaCode: z.string().trim().min(4).max(12),
    parkId: z.string().min(1),
  }),
  z.object({
    action: z.literal("toggle_park_admin"),
    adminId: z.string().min(1),
    active: z.boolean(),
  }),
  z.object({
    action: z.literal("toggle_tv_board"),
    parkId: z.string().optional(),
    enabled: z.boolean(),
  }),
]);

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(["super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const isOwner = Boolean(auth.session.isOwner);
  const body = await req.json();
  const parsed = AdminActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid admin command" },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // Owner-only governance actions: parks, park admins, global settings, and user bans
  if (
    data.action === "create_park" ||
    data.action === "delete_park" ||
    data.action === "update_park" ||
    data.action === "create_park_admin" ||
    data.action === "toggle_park_admin" ||
    data.action === "assign_vendor_park" ||
    data.action === "update_settings" ||
    data.action === "toggle_ban"
  ) {
    if (!isOwner) {
      return NextResponse.json(
        {
          error:
            "Forbidden: Global Owner privileges required for this action.",
        },
        { status: 403 }
      );
    }
  }

  if (data.action === "create_park") {
    const park = await createFoodPark(
      {
        name: data.name,
        city: data.city,
        address: data.address,
        gstNumber: data.gstNumber,
        platformFeePct: data.platformFeePct,
      },
      auth.session.name
    );
    const parks = await listFoodParks();
    return NextResponse.json({ park, parks }, { status: 201 });
  }

  if (data.action === "update_park") {
    const park = await updateFoodPark(
      data.parkId,
      { name: data.name, city: data.city, address: data.address },
      auth.session.name
    );
    if (!park) {
      return NextResponse.json({ error: "Food park not found" }, { status: 404 });
    }
    const [parks, parkAdmins] = await Promise.all([listFoodParks(), listParkAdmins()]);
    return NextResponse.json({ park, parks, parkAdmins });
  }

  if (data.action === "delete_park") {
    const res = await deleteFoodPark(data.parkId, auth.session.name);
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.status });
    }
    const parkAdmins = await listParkAdmins();
    return NextResponse.json({ parks: res.parks, parkAdmins });
  }

  if (data.action === "create_park_admin") {
    const created = await createParkAdmin(
      {
        name: data.name,
        email: data.email,
        password: data.password,
        mfaCode: data.mfaCode,
        parkId: data.parkId,
      },
      auth.session.name
    );
    if (!created.ok) {
      return NextResponse.json({ error: created.error }, { status: created.status });
    }
    const parkAdmins = await listParkAdmins();
    return NextResponse.json({ admin: created.admin, parkAdmins }, { status: 201 });
  }

  if (data.action === "toggle_park_admin") {
    const updated = await toggleParkAdminActive(
      data.adminId,
      data.active,
      auth.session.name
    );
    if (!updated) {
      return NextResponse.json({ error: "Park admin not found" }, { status: 404 });
    }
    const parkAdmins = await listParkAdmins();
    return NextResponse.json({ admin: updated, parkAdmins });
  }

  if (data.action === "verify_vendor") {
    if (!isOwner && auth.session.assignedParkId) {
      const targetShop = await getShopById(data.shopId);
      if (targetShop && targetShop.parkId !== auth.session.assignedParkId) {
        return NextResponse.json(
          { error: "Forbidden: vendor belongs to another Food Park." },
          { status: 403 }
        );
      }
    }
    const shop = await updateVendorVerification(
      data.shopId,
      data.status,
      auth.session.name
    );
    return NextResponse.json({ shop });
  }

  if (data.action === "assign_vendor_park") {
    const moved = await assignShopToFoodPark(data.shopId, data.parkId);
    if (!moved) {
      return NextResponse.json(
        { error: "Vendor stall or target Food Park not found." },
        { status: 404 }
      );
    }
    await appendAuditLog({
      actorRole: "super-admin",
      actorName: auth.session.name,
      action: "VENDOR_PARK_ASSIGNED",
      targetId: moved.shop.id,
      details: `Bound ${moved.shop.name} (${moved.shop.stallNumber}) and dishes to ${moved.park.name} (${moved.park.id})`,
    });
    return NextResponse.json({ shop: moved.shop, park: moved.park });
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
    const targetParkId = isOwner
      ? data.parkId || DEFAULT_PARK_ID
      : auth.session.assignedParkId || DEFAULT_PARK_ID;
    const [tables, park] = await Promise.all([
      addParkTables(
        {
          parkId: targetParkId,
          tableInput: data.tableInput,
          batchCount: data.batchCount,
        },
        auth.session.name
      ),
      getFoodPark(targetParkId),
    ]);
    return NextResponse.json({
      tables,
      signedTableLinks: buildSignedTableQrLinks(park.id, tables),
    });
  }

  if (data.action === "remove_table") {
    const targetParkId = isOwner
      ? data.parkId || DEFAULT_PARK_ID
      : auth.session.assignedParkId || DEFAULT_PARK_ID;
    const [tables, park] = await Promise.all([
      removeParkTable(data.tableCode, auth.session.name, targetParkId),
      getFoodPark(targetParkId),
    ]);
    return NextResponse.json({
      tables,
      signedTableLinks: buildSignedTableQrLinks(park.id, tables),
    });
  }

  if (data.action === "toggle_tv_board") {
    const targetParkId = isOwner
      ? data.parkId || DEFAULT_PARK_ID
      : auth.session.assignedParkId || DEFAULT_PARK_ID;
    const park = await toggleParkTvBoard(
      targetParkId,
      data.enabled,
      auth.session.name
    );
    if (!park) {
      return NextResponse.json({ error: "Food park not found" }, { status: 404 });
    }
    const parks = isOwner ? await listFoodParks() : [park];
    return NextResponse.json({ park, parks });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
