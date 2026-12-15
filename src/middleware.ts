import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const COOKIE_NAME = "manomay_auth";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET || "manomay-dev-jwt-secret-change-me";
  return new TextEncoder().encode(secret);
}

const PUBLIC_PATHS = [
  "/",
  "/login",
  "/login/consumer",
  "/login/vendor",
  "/signup/consumer",
  "/signup/vendor",
];

const ROLE_RULES: Array<{ prefix: string; allowedRoles: string[] }> = [
  { prefix: "/dashboard", allowedRoles: ["customer"] },
  { prefix: "/menu", allowedRoles: ["customer", "super-admin"] },
  { prefix: "/shop", allowedRoles: ["customer", "super-admin"] },
  { prefix: "/cart", allowedRoles: ["customer", "super-admin"] },
  { prefix: "/checkout", allowedRoles: ["customer", "super-admin"] },
  { prefix: "/confirmation", allowedRoles: ["customer", "super-admin"] },
  { prefix: "/vendor", allowedRoles: ["vendor"] },
  { prefix: "/portal", allowedRoles: ["vendor"] },
  { prefix: "/admin", allowedRoles: ["super-admin"] },
  { prefix: "/park", allowedRoles: ["customer", "vendor", "super-admin"] },
  { prefix: "/home", allowedRoles: ["customer", "vendor", "super-admin"] },
];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (
    PUBLIC_PATHS.includes(pathname) ||
    pathname === "/vendors" ||
    pathname.startsWith("/vendors/")
  ) {
    // Tenant isolation for /portal/[vendor_id]/* and redirect legacy /vendor
  if (role === "vendor" && pathname === "/vendor") {
    const dest = req.nextUrl.clone();
    dest.pathname = `/portal/${encodeURIComponent(shopId || "stall-03")}/dashboard`;
    return NextResponse.redirect(dest);
  }

  if (pathname.startsWith("/portal")) {
    const routeVendorId = decodeURIComponent(pathname.split("/")[2] || "");
    if (!shopId) {
      const loginUrl = req.nextUrl.clone();
      loginUrl.pathname = "/login/vendor";
      return NextResponse.redirect(loginUrl);
    }
    if (!routeVendorId || routeVendorId !== shopId) {
      const ownPortal = req.nextUrl.clone();
      ownPortal.pathname = `/portal/${encodeURIComponent(shopId)}/dashboard`;
      return NextResponse.redirect(ownPortal);
    }
  }

  return NextResponse.next();
  }

  const token = req.cookies.get(COOKIE_NAME)?.value;
  let role: string | null = null;
  let shopId: string | null = null;

  if (token) {
    try {
      const { payload } = await jwtVerify(token, getJwtSecret());
      role = typeof payload.role === "string" ? payload.role : null;
      shopId = typeof payload.shopId === "string" ? payload.shopId : null;
    } catch {
      role = null;
      shopId = null;
    }
  }

  // Require login for all application pages
  if (!role) {
    const loginUrl = req.nextUrl.clone();
    loginUrl.pathname = "/";
    loginUrl.searchParams.set("next", pathname);
    const matched = ROLE_RULES.find((r) => pathname.startsWith(r.prefix));
    if (matched) {
      loginUrl.searchParams.set("required", matched.allowedRoles[0]);
    }
    return NextResponse.redirect(loginUrl);
  }

  const matched = ROLE_RULES.find((r) => pathname.startsWith(r.prefix));
  if (matched && !matched.allowedRoles.includes(role)) {
    const loginUrl = req.nextUrl.clone();
    loginUrl.pathname = "/";
    loginUrl.searchParams.set("required", matched.allowedRoles[0]);
    loginUrl.searchParams.set("denied", role);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Tenant isolation for /portal/[vendor_id]/* and redirect legacy /vendor
  if (role === "vendor" && pathname === "/vendor") {
    const dest = req.nextUrl.clone();
    dest.pathname = `/portal/${encodeURIComponent(shopId || "stall-03")}/dashboard`;
    return NextResponse.redirect(dest);
  }

  if (pathname.startsWith("/portal")) {
    const routeVendorId = decodeURIComponent(pathname.split("/")[2] || "");
    if (!shopId) {
      const loginUrl = req.nextUrl.clone();
      loginUrl.pathname = "/login/vendor";
      return NextResponse.redirect(loginUrl);
    }
    if (!routeVendorId || routeVendorId !== shopId) {
      const ownPortal = req.nextUrl.clone();
      ownPortal.pathname = `/portal/${encodeURIComponent(shopId)}/dashboard`;
      return NextResponse.redirect(ownPortal);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)",
  ],
};
