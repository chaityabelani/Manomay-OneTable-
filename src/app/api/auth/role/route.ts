import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, getCurrentSession, signRoleToken } from "@/lib/auth";
import type { UserRole } from "@/types/manomay";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getCurrentSession();
  return NextResponse.json({ session });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const role = (body.role as UserRole) || "customer";
  const name =
    role === "super-admin"
      ? "Park Director"
      : role === "vendor"
        ? "Stall Chef"
        : "Table Diner";

  const token = await signRoleToken({
    userId: `usr-${role}`,
    name,
    role,
    shopId: body.shopId,
    parkId: "park-indiranagar-01",
  });

  const res = NextResponse.json({ ok: true, role, name });
  res.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24,
  });
  return res;
}
