import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import type { UserRole } from "@/types/manomay";

const COOKIE_NAME = "manomay_auth";

export const ROLE_COOKIE_MAP: Record<UserRole, string> = {
  customer: "manomay_customer",
  vendor: "manomay_vendor",
  "super-admin": "manomay_admin",
};

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET || "manomay-dev-jwt-secret-change-me";
  return new TextEncoder().encode(secret);
}

export interface AuthSessionPayload {
  userId: string;
  name: string;
  role: UserRole;
  isOwner?: boolean;
  assignedParkId?: string;
  shopId?: string;
  shopName?: string;
  shopSlug?: string;
  stallNumber?: string;
  cuisine?: string;
  parkId?: string;
}

export async function signRoleToken(payload: AuthSessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(getJwtSecret());
}

export async function verifyRoleToken(token: string): Promise<AuthSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    return {
      userId: String(payload.userId),
      name: String(payload.name),
      role: payload.role as UserRole,
      isOwner:
        typeof payload.isOwner === "boolean"
          ? payload.isOwner
          : payload.role === "super-admin" && String(payload.userId) === "usr-super-admin",
      assignedParkId: payload.assignedParkId
        ? String(payload.assignedParkId)
        : undefined,
      shopId: payload.shopId ? String(payload.shopId) : undefined,
      shopName: payload.shopName ? String(payload.shopName) : undefined,
      shopSlug: payload.shopSlug ? String(payload.shopSlug) : undefined,
      stallNumber: payload.stallNumber ? String(payload.stallNumber) : undefined,
      cuisine: payload.cuisine ? String(payload.cuisine) : undefined,
      parkId: payload.parkId ? String(payload.parkId) : undefined,
    };
  } catch {
    return null;
  }
}

export function setRoleSessionCookies(
  res: NextResponse,
  role: UserRole,
  token: string
): void {
  const cookieOpts = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24,
  };
  res.cookies.set(ROLE_COOKIE_MAP[role], token, cookieOpts);
  res.cookies.set(COOKIE_NAME, token, cookieOpts);
}

export function clearRoleSessionCookies(
  res: NextResponse,
  scope?: UserRole | "all"
): void {
  if (!scope || scope === "all") {
    res.cookies.delete(COOKIE_NAME);
    res.cookies.delete(ROLE_COOKIE_MAP.customer);
    res.cookies.delete(ROLE_COOKIE_MAP.vendor);
    res.cookies.delete(ROLE_COOKIE_MAP["super-admin"]);
    return;
  }
  res.cookies.delete(ROLE_COOKIE_MAP[scope]);
  res.cookies.delete(COOKIE_NAME);
}

export async function getCurrentSession(
  preferredRole?: UserRole
): Promise<AuthSessionPayload | null> {
  const cookieStore = await cookies();

  if (preferredRole) {
    const roleToken = cookieStore.get(ROLE_COOKIE_MAP[preferredRole])?.value;
    if (roleToken) {
      const parsed = await verifyRoleToken(roleToken);
      if (parsed && parsed.role === preferredRole) return parsed;
    }
    const fallbackToken = cookieStore.get(COOKIE_NAME)?.value;
    if (fallbackToken) {
      const parsed = await verifyRoleToken(fallbackToken);
      if (parsed && parsed.role === preferredRole) return parsed;
    }
    return null;
  }

  const primaryToken = cookieStore.get(COOKIE_NAME)?.value;
  if (primaryToken) {
    const parsed = await verifyRoleToken(primaryToken);
    if (parsed) return parsed;
  }

  for (const cookieName of Object.values(ROLE_COOKIE_MAP)) {
    const token = cookieStore.get(cookieName)?.value;
    if (token) {
      const parsed = await verifyRoleToken(token);
      if (parsed) return parsed;
    }
  }
  return null;
}

export async function requireRole(
  allowed: UserRole[]
): Promise<{ ok: true; session: AuthSessionPayload } | { ok: false; status: 401 | 403; error: string }> {
  const cookieStore = await cookies();

  // Check role-scoped cookies first so simultaneous Vendor + Consumer tabs stay isolated
  for (const allowedRole of allowed) {
    const token = cookieStore.get(ROLE_COOKIE_MAP[allowedRole])?.value;
    if (token) {
      const parsed = await verifyRoleToken(token);
      if (parsed && parsed.role === allowedRole) {
        return { ok: true, session: parsed };
      }
    }
  }

  const session = await getCurrentSession();
  if (!session) {
    return { ok: false, status: 401, error: "Authentication required" };
  }
  if (!allowed.includes(session.role)) {
    return {
      ok: false,
      status: 403,
      error: `Forbidden: requires role ${allowed.join(" or ")}`,
    };
  }
  return { ok: true, session };
}

export const AUTH_COOKIE_NAME = COOKIE_NAME;
