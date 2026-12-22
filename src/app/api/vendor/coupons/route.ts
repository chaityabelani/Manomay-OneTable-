import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import {
  createCoupon,
  listCoupons,
  toggleCouponActive,
} from "@/lib/portal-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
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
  const shopId =
    auth.session.role === "vendor"
      ? auth.session.shopId!
      : req.nextUrl.searchParams.get("shopId") || "all";
  const coupons = await listCoupons(shopId);
  return NextResponse.json({ coupons });
}

const CreateCouponSchema = z.object({
  shopId: z.string().default("all"),
  code: z.string().min(3).max(20),
  type: z.enum(["percentage", "fixed"]),
  value: z.number().positive(),
  minOrder: z.number().nonnegative().default(0),
  usageLimit: z.number().int().positive().default(100),
});

export async function POST(req: NextRequest) {
  const auth = await requireRole(["vendor"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const body = await req.json();
  const parsed = CreateCouponSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid coupon" },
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
  const coupon = await createCoupon({ ...parsed.data, shopId });
  return NextResponse.json({ coupon }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(["vendor"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const body = await req.json();
  if (!body.id) {
    return NextResponse.json({ error: "Missing coupon id" }, { status: 400 });
  }
  if (!auth.session.shopId) {
    return NextResponse.json(
      { error: "Vendor stall profile not configured" },
      { status: 400 }
    );
  }
  const ok = await toggleCouponActive(
    String(body.id),
    Boolean(body.active),
    auth.session.shopId
  );
  if (!ok) {
    return NextResponse.json({ error: "Coupon not found for your stall" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
