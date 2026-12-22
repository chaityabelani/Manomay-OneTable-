import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { resolveShopForSession } from "@/lib/data-service";
import {
  createPayoutRequest,
  getVendorLedgerSummary,
  listPayoutRequests,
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
  const [ledger, payouts] = await Promise.all([
    getVendorLedgerSummary(shopId),
    listPayoutRequests(shopId),
  ]);
  return NextResponse.json({ ledger, payouts });
}

const PayoutSchema = z.object({
  shopId: z.string().optional(),
  amount: z.number().positive(),
  destination: z.string().min(4),
});

export async function POST(req: NextRequest) {
  const auth = await requireRole(["vendor"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const parsed = PayoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid withdrawal request" },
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
  const shop = await resolveShopForSession({ ...auth.session, shopId });
  const res = await createPayoutRequest({
    shopId,
    shopName: shop?.name || "Food Stall",
    amount: parsed.data.amount,
    destination: parsed.data.destination,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 400 });
  }
  return NextResponse.json({ payout: res.payout }, { status: 201 });
}
