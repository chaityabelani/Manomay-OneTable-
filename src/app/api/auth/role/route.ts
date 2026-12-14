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
      ? "Chaitya Belani"
      : role === "vendor"
        ? "Rajesh Sharma"
        : "Aarav Mehta";

  const token = await signRoleToken({
    userId:
      role === "super-admin"
        ? "usr-super-admin"
        : role === "vendor"
          ? "usr-vendor"
          : "usr-customer",
    name,
    role,
    shopId: role === "vendor" ? body.shopId || "stall-03" : undefined,
    parkId: "park-indiranagar-01",
  });

  const res = NextResponse.json({ ok: true, role, name });
  res.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(AUTH_COOKIE_NAME);
  return res;
}
