import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const COOKIE_NAME = "manomay_auth";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET || "manomay-dev-jwt-secret-change-me";
  return new TextEncoder().encode(secret);
}

const ROUTE_RULES: Array<{ prefix: string; requiredRole: string }> = [
  { prefix: "/dashboard", requiredRole: "customer" },
  { prefix: "/vendor", requiredRole: "vendor" },
  { prefix: "/admin", requiredRole: "super-admin" },
];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const matched = ROUTE_RULES.find((r) => pathname.startsWith(r.prefix));
  if (!matched) {
    return NextResponse.next();
  }

  const token = req.cookies.get(COOKIE_NAME)?.value;
  let role: string | null = null;

  if (token) {
    try {
      const { payload } = await jwtVerify(token, getJwtSecret());
      role = typeof payload.role === "string" ? payload.role : null;
    } catch {
      role = null;
    }
  }

  if (role === matched.requiredRole) {
    return NextResponse.next();
  }

  const loginUrl = req.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.searchParams.set("required", matched.requiredRole);
  loginUrl.searchParams.set("next", pathname);
  if (role && role !== matched.requiredRole) {
    loginUrl.searchParams.set("denied", role);
  }
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/dashboard/:path*", "/vendor/:path*", "/admin/:path*"],
};
