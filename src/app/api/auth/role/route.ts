import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AUTH_COOKIE_NAME, getCurrentSession, signRoleToken } from "@/lib/auth";
import { authenticateRegisteredUser } from "@/lib/auth-store";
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
      {
        error:
          parsed.error.issues[0]?.message ||
          "Valid email and password (4+ chars) required.",
      },
      { status: 400 }
    );
  }

  const { role, email, password, name, shopId } = parsed.data;

  // Verify against registered password-hashed accounts when present
  if (email && password) {
    const authResult = await authenticateRegisteredUser({
      role: role as UserRole,
      email,
      password,
    });
    if (authResult.found) {
      if (!authResult.ok) {
        return NextResponse.json(
          { error: authResult.error },
          { status: authResult.status }
        );
      }

      const token = await signRoleToken({
        userId: authResult.user.userId,
        name: authResult.user.name,
        role: authResult.user.role,
        shopId: authResult.user.shopId,
        parkId: authResult.user.parkId,
      });
      const resolvedShopId = authResult.user.shopId || "stall-03";
      const res = NextResponse.json({
        ok: true,
        role: authResult.user.role,
        name: authResult.user.name,
        shopId: authResult.user.shopId,
        redirectTo:
          authResult.user.role === "vendor"
            ? `/portal/${encodeURIComponent(resolvedShopId)}/dashboard`
            : authResult.user.role === "super-admin"
              ? "/admin"
              : "/menu?table=08",
      });
      res.cookies.set(AUTH_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24,
      });
      return res;
    }
  }

  // Fallback for quick demo sign-ins when email has not been explicitly registered
  const resolvedName =
    name?.trim() ||
    (email
      ? email.split("@")[0].replace(/[._-]/g, " ")
      : role === "super-admin"
        ? "Chaitya Belani"
        : role === "vendor"
          ? "Rajesh Sharma"
          : "Aarav Mehta");

  const assignedShopId = role === "vendor" ? shopId || "stall-03" : undefined;

  const token = await signRoleToken({
    userId:
      role === "super-admin"
        ? "usr-super-admin"
        : role === "vendor"
          ? "usr-vendor"
          : "usr-customer",
    name: resolvedName,
    role: role as UserRole,
    shopId: assignedShopId,
    parkId: "park-indiranagar-01",
  });

  const res = NextResponse.json({
    ok: true,
    role,
    name: resolvedName,
    shopId: assignedShopId,
    redirectTo:
      role === "vendor"
        ? `/portal/${encodeURIComponent(assignedShopId!)}/dashboard`
        : role === "super-admin"
          ? "/admin"
          : "/menu?table=08",
  });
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
