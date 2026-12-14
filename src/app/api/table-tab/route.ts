import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import {
  addItemToSharedTab,
  clearSharedTab,
  resolveOrCreateTableSession,
} from "@/lib/data-service";
import { DEFAULT_PARK_ID } from "@/lib/seed";
import { signTableToken } from "@/lib/table-session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireRole(["customer", "vendor", "super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const parkId = req.nextUrl.searchParams.get("parkId") || DEFAULT_PARK_ID;
  const table = req.nextUrl.searchParams.get("table") || "TBL-08";
  const token = req.nextUrl.searchParams.get("token") || undefined;
  const mint = req.nextUrl.searchParams.get("mint") === "1";

  const session = await resolveOrCreateTableSession({ parkId, table, token });
  const signedToken = mint ? signTableToken(parkId, session.tableNumber) : undefined;

  return NextResponse.json({ session, signedToken });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(["customer", "super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await req.json();
    const parkId = body.parkId || DEFAULT_PARK_ID;
    const tableNumber = body.tableNumber || "TBL-08";
    const item = body.item;
    if (!item?.productId || !item?.name) {
      return NextResponse.json({ error: "Invalid shared tab item" }, { status: 400 });
    }
    const session = await addItemToSharedTab({ parkId, tableNumber, item });
    return NextResponse.json({ session });
  } catch (err) {
    console.error("[POST /api/table-tab]", err);
    return NextResponse.json({ error: "Failed to update table tab" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireRole(["customer", "super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const parkId = req.nextUrl.searchParams.get("parkId") || DEFAULT_PARK_ID;
  const table = req.nextUrl.searchParams.get("table") || "TBL-08";
  await clearSharedTab(parkId, table);
  return NextResponse.json({ ok: true });
}
