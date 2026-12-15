import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AUTH_COOKIE_NAME, signRoleToken } from "@/lib/auth";
import { registerAccount } from "@/lib/auth-store";

export const dynamic = "force-dynamic";

const RegisterSchema = z.object({
  role: z.enum(["customer", "vendor"]),
  name: z.string().min(2, "Full name is required (min 2 chars)."),
  email: z.string().email("Valid email address is required."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  phone: z.string().optional(),
  stallName: z.string().optional(),
  cuisine: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = RegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration fields." },
        { status: 400 }
      );
    }

    if (
      parsed.data.role === "vendor" &&
      (!parsed.data.stallName || parsed.data.stallName.trim().length < 2)
    ) {
      return NextResponse.json(
        { error: "Stall / Kitchen name is required for Vendor sign-up." },
        { status: 400 }
      );
    }

    const result = await registerAccount(parsed.data);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const token = await signRoleToken({
      userId: result.user.userId,
      name: result.user.name,
      role: result.user.role,
      shopId: result.user.shopId,
      shopName: result.user.shopName,
      shopSlug: result.user.shopSlug,
      stallNumber: result.user.stallNumber,
      cuisine: result.user.cuisine,
      parkId: result.user.parkId,
    });

    const redirectTo =
      result.user.role === "vendor"
        ? `/portal/${encodeURIComponent(result.user.shopId || "stall-03")}/dashboard`
        : "/menu?table=08";

    const res = NextResponse.json(
      {
        ok: true,
        role: result.user.role,
        name: result.user.name,
        shopId: result.user.shopId,
        redirectTo,
      },
      { status: 201 }
    );
    res.cookies.set(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return res;
  } catch (err) {
    console.error("[POST /api/auth/register]", err);
    return NextResponse.json(
      { error: "Unable to create account right now." },
      { status: 500 }
    );
  }
}
