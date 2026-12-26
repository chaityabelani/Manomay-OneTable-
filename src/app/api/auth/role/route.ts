import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  clearRoleSessionCookies,
  getCurrentSession,
  setRoleSessionCookies,
  signRoleToken,
} from "@/lib/auth";
import {
  authenticateRegisteredUser,
  resolveVendorShopForLogin,
} from "@/lib/auth-store";
import { authenticateParkAdmin } from "@/lib/portal-service";
import { getFoodPark } from "@/lib/data-service";
import { DEFAULT_PARK_ID } from "@/lib/seed";
import { resolveSupabaseAuthConfig } from "@/lib/supabase-auth";
import type { UserRole } from "@/types/manomay";

export const dynamic = "force-dynamic";

function parseScopeParam(raw: string | null): UserRole | undefined {
  if (raw === "customer" || raw === "vendor" || raw === "super-admin") {
    return raw;
  }
  if (raw === "admin") return "super-admin";
  return undefined;
}

export async function GET(req: NextRequest) {
  const scope = parseScopeParam(req.nextUrl.searchParams.get("scope"));
  const requestedParkId = req.nextUrl.searchParams.get("parkId") || undefined;
  const session = await getCurrentSession(scope);
  const sb = resolveSupabaseAuthConfig();
  const targetParkId =
    session?.assignedParkId || requestedParkId || session?.parkId;
  const park = await getFoodPark(targetParkId, true).catch(() => null);
  return NextResponse.json({
    session,
    tvBoardEnabled: park ? park.tvBoardEnabled !== false : true,
    supabaseAuthConfigured: Boolean(sb),
    supabaseProjectRef: sb?.projectRef ?? null,
  });
}

const LoginSchema = z.object({
  role: z.enum(["customer", "vendor", "super-admin"]).default("customer"),
  email: z.string().trim().email().optional(),
  password: z.string().min(4).optional(),
  mfaPin: z.string().optional(),
  name: z.string().optional(),
  shopId: z.string().optional(),
});

function getAdminAuthConfig() {
  return {
    email: (process.env.ADMIN_EMAIL || "superadmin@manomay.in").trim().toLowerCase(),
    password: (process.env.ADMIN_PASSWORD || "Manomay2026!").trim(),
    mfaCode: (process.env.ADMIN_MFA_CODE || "908108").trim(),
  };
}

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

  const { role, email, password, mfaPin, name, shopId } = parsed.data;

  // Enforce Admin credentials & MFA code upfront for super-admin access
  if (role === "super-admin") {
    const adminCfg = getAdminAuthConfig();
    const normalizedEmail = email?.trim().toLowerCase() || "";

    // 1a. Primary Manomay Owner check
    if (normalizedEmail === adminCfg.email) {
      if (!mfaPin || mfaPin.trim() !== adminCfg.mfaCode) {
        return NextResponse.json(
          { error: "Invalid Admin MFA Auth Code." },
          { status: 401 }
        );
      }
      if (!password || password.trim() !== adminCfg.password) {
        return NextResponse.json(
          { error: "Invalid Admin email or password." },
          { status: 401 }
        );
      }
      const token = await signRoleToken({
        userId: "usr-super-admin",
        name: name?.trim() || "Manomay Owner",
        role: "super-admin",
        isOwner: true,
        parkId: "park-indiranagar-01",
      });
      const res = NextResponse.json({
        ok: true,
        role: "super-admin",
        isOwner: true,
        name: name?.trim() || "Manomay Owner",
        redirectTo: "/admin",
      });
      setRoleSessionCookies(res, "super-admin", token);
      return res;
    }

    // 1b. Owner-created Food Park Admin check
    if (normalizedEmail && password && mfaPin) {
      const parkAdminRes = await authenticateParkAdmin({
        email: normalizedEmail,
        password,
        mfaPin,
      });
      if (parkAdminRes.found) {
        if (!parkAdminRes.ok) {
          return NextResponse.json(
            { error: parkAdminRes.error },
            { status: parkAdminRes.status }
          );
        }
        const pa = parkAdminRes.admin;
        const token = await signRoleToken({
          userId: pa.id,
          name: pa.name,
          role: "super-admin",
          isOwner: false,
          assignedParkId: pa.parkId,
          parkId: pa.parkId,
        });
        const res = NextResponse.json({
          ok: true,
          role: "super-admin",
          isOwner: false,
          assignedParkId: pa.parkId,
          name: pa.name,
          redirectTo: "/admin",
        });
        setRoleSessionCookies(res, "super-admin", token);
        return res;
      }
    }

    return NextResponse.json(
      { error: "Invalid Admin email, password, or MFA Auth Code." },
      { status: 401 }
    );
  }

  // 1. Verify registered password-hashed accounts first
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

      const resolvedShopId = authResult.user.shopId;
      if (authResult.user.role === "vendor" && !resolvedShopId) {
        return NextResponse.json(
          { error: "No vendor stall linked to this account. Register a stall first." },
          { status: 400 }
        );
      }

      const token = await signRoleToken({
        userId: authResult.user.userId,
        name: authResult.user.name,
        role: authResult.user.role,
        shopId: resolvedShopId,
        shopName: authResult.user.shopName,
        shopSlug: authResult.user.shopSlug,
        stallNumber: authResult.user.stallNumber,
        cuisine: authResult.user.cuisine,
        parkId: authResult.user.parkId,
      });

      const res = NextResponse.json({
        ok: true,
        role: authResult.user.role,
        name: authResult.user.name,
        shopId: resolvedShopId,
        shopName: authResult.user.shopName,
        parkId: authResult.user.parkId,
        redirectTo:
          authResult.user.role === "vendor"
            ? `/portal/${encodeURIComponent(resolvedShopId!)}/dashboard`
            : authResult.user.role === "super-admin"
              ? "/admin"
              : "/menu?table=08",
      });
      setRoleSessionCookies(res, authResult.user.role, token);
      return res;
    }
  }

  // 2. Super-Admin server-verified credential check when not in Supabase Auth
  if (role === "super-admin") {
    const adminCfg = getAdminAuthConfig();
    if (
      !email ||
      email.trim().toLowerCase() !== adminCfg.email ||
      !password ||
      password.trim() !== adminCfg.password.trim()
    ) {
      return NextResponse.json(
        { error: "Invalid Admin email or password." },
        { status: 401 }
      );
    }
  }

  // 3. Match existing food-park stall when logging in with an unregistered demo/stall email
  const matchedShop =
    role === "vendor"
      ? await resolveVendorShopForLogin(email, shopId)
      : null;

  const assignedShopId =
    role === "vendor" ? matchedShop?.id || (shopId && shopId !== "auto" ? shopId : undefined) : undefined;

  if (role === "vendor" && !assignedShopId) {
    return NextResponse.json(
      { error: "No vendor stalls found yet. Please register a new vendor stall first." },
      { status: 404 }
    );
  }

  const resolvedName =
    name?.trim() ||
    (email
      ? email.split("@")[0].replace(/[._-]/g, " ")
      : role === "super-admin"
        ? "Chaitya Belani"
        : role === "vendor"
          ? matchedShop?.name || "Vendor Partner"
          : "Aarav Mehta");

  const token = await signRoleToken({
    userId:
      role === "super-admin"
        ? "usr-super-admin"
        : role === "vendor"
          ? `usr-${assignedShopId}`
          : "usr-customer",
    name: resolvedName,
    role: role as UserRole,
    shopId: assignedShopId,
    shopName: matchedShop?.name,
    shopSlug: matchedShop?.slug,
    stallNumber: matchedShop?.stallNumber,
    cuisine: matchedShop?.cuisine,
    parkId: matchedShop?.parkId || DEFAULT_PARK_ID,
  });

  const res = NextResponse.json({
    ok: true,
    role,
    name: resolvedName,
    shopId: assignedShopId,
    shopName: matchedShop?.name,
    parkId: matchedShop?.parkId || DEFAULT_PARK_ID,
    redirectTo:
      role === "vendor"
        ? `/portal/${encodeURIComponent(assignedShopId!)}/dashboard`
        : role === "super-admin"
          ? "/admin"
          : "/menu?table=08",
  });
  setRoleSessionCookies(res, role as UserRole, token);
  return res;
}

export async function DELETE(req: NextRequest) {
  const scope = parseScopeParam(req.nextUrl.searchParams.get("scope"));
  const res = NextResponse.json({ ok: true });
  clearRoleSessionCookies(res, scope || "all");
  return res;
}
