import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { requireRole } from "@/lib/auth";
import { listOrders, listShops } from "@/lib/data-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireRole(["super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const isOwner = Boolean(auth.session.isOwner);
  const requestedParkId = req.nextUrl.searchParams.get("parkId") || undefined;
  const scopedParkId = isOwner ? requestedParkId : auth.session.assignedParkId;

  const [orders, shops] = await Promise.all([
    listOrders({ parkId: scopedParkId }),
    listShops(scopedParkId),
  ]);
  const shopMap = new Map(shops.map((s) => [s.id, s]));

  const rows = orders.map((ord) => {
    const shop = shopMap.get(ord.shopId);
    const commissionPct = shop?.commissionPct ?? 8;
    const platformCut = Math.round(ord.subtotal * (commissionPct / 100));
    const netVendorPayout = ord.subtotal - platformCut;

    return {
      "Receipt ID": ord.receiptCode,
      "KOT Code": ord.kotCode,
      Stall: `${ord.stallNumber} - ${ord.shopName}`,
      Table: ord.tableNumber,
      Items: ord.items.map((i) => `${i.name} x${i.quantity}`).join("; "),
      "Gross Food (INR)": ord.subtotal,
      "GST 5% (INR)": ord.gstAmount,
      "Platform Fee (INR)": ord.platformFee,
      "Total Collected (INR)": ord.totalAmount,
      "Stall Commission %": commissionPct,
      "Net Vendor Payout (INR)": netVendorPayout,
      "KOT Status": ord.status.toUpperCase(),
      "Payment Status": ord.paymentStatus.toUpperCase(),
      "Payment Ref": ord.paymentId || "PENDING",
      "Created At": ord.createdAt,
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Site-Wide Metrics");

  const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;
  const filename = `manomay-sitewide-metrics-${new Date().toISOString().slice(0, 10)}.xlsx`;

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
