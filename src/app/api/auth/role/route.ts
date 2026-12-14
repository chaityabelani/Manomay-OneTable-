import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AUTH_COOKIE_NAME, getCurrentSession, signRoleToken } from "@/lib/auth";
import type { UserRole } from "@/types/manomay";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getCurrentSession();
  return NextResponse.json({ session });
}

const LoginSchema = z.object({
  role: z.enum(["customer", "vendor", "super-admin"]).default("customer"),
  email: z.string().email().optional(),
  password: z.string().min(4).optional(),
  name: z.string().optional(),
  shopId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Valid email and password (4+ chars) required." },
      { status: 400 }
    );
  }

  const { role, email, name, shopId } = parsed.data;
  const resolvedName =
    name?.trim() ||
    (email
      ? email.split("@")[0].replace(/[._-]/g, " ")
      : role === "super-admin"
        ? "Chaitya Belani"
        : role === "vendor"
          ? "Rajesh Sharma"
          : "Aarav Mehta");

  const token = await signRoleToken({
    userId:
      role === "super-admin"
        ? "usr-super-admin"
        : role === "vendor"
          ? "usr-vendor"
          : "usr-customer",
    name: resolvedName,
    role: role as UserRole,
    shopId: role === "vendor" ? shopId || "stall-03" : undefined,
    parkId: "park-indiranagar-01",
  });

  const res = NextResponse.json({ ok: true, role, name: resolvedName });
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
