import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { UserRole } from "@/types/manomay";

const COOKIE_NAME = "manomay_auth";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET || "manomay-dev-jwt-secret-change-me";
  return new TextEncoder().encode(secret);
}

export interface AuthSessionPayload {
  userId: string;
  name: string;
  role: UserRole;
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

export async function getCurrentSession(): Promise<AuthSessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyRoleToken(token);
}

export async function requireRole(
  allowed: UserRole[]
): Promise<{ ok: true; session: AuthSessionPayload } | { ok: false; status: 401 | 403; error: string }> {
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
