import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const COOKIE_NAME = "manomay_auth";
const ROLE_COOKIES: Record<string, string> = {
  customer: "manomay_customer",
  vendor: "manomay_vendor",
  "super-admin": "manomay_admin",
};

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET || "manomay-dev-jwt-secret-change-me";
  return new TextEncoder().encode(secret);
}

const PUBLIC_PATHS = [
  "/",
  "/login",
  "/login/consumer",
  "/login/vendor",
  "/login/admin",
  "/signup/consumer",
  "/signup/vendor",
];

const ROLE_RULES: Array<{ prefix: string; allowedRoles: string[] }> = [
  { prefix: "/dashboard", allowedRoles: ["customer"] },
  { prefix: "/menu", allowedRoles: ["customer"] },
  { prefix: "/vendors", allowedRoles: ["customer"] },
  { prefix: "/shop", allowedRoles: ["customer"] },
  { prefix: "/cart", allowedRoles: ["customer"] },
  { prefix: "/checkout", allowedRoles: ["customer"] },
  { prefix: "/confirmation", allowedRoles: ["customer"] },
  { prefix: "/vendor", allowedRoles: ["vendor"] },
  { prefix: "/portal", allowedRoles: ["vendor"] },
  { prefix: "/admin", allowedRoles: ["super-admin"] },
  { prefix: "/park", allowedRoles: ["customer"] },
  { prefix: "/home", allowedRoles: ["customer"] },
];

function buildRoleLoginUrl(
  req: NextRequest,
  targetRole: string | undefined,
  opts?: { denied?: string; error?: string; nextOverride?: string }
): URL {
  const loginUrl = req.nextUrl.clone();
  loginUrl.pathname =
    targetRole === "customer"
      ? "/login/consumer"
      : targetRole === "vendor"
        ? "/login/vendor"
        : targetRole === "super-admin"
          ? "/login/admin"
          : "/login";
  loginUrl.search = "";
  const nextTarget =
    opts?.nextOverride ?? `${req.nextUrl.pathname}${req.nextUrl.search}`;
  loginUrl.searchParams.set("next", nextTarget);
  if (targetRole) {
    loginUrl.searchParams.set("required", targetRole);
  }
  if (opts?.denied) {
    loginUrl.searchParams.set("denied", opts.denied);
  }
  if (opts?.error) {
    loginUrl.searchParams.set("error", opts.error);
  }
  return loginUrl;
}

async function readJwtToken(
  token: string | undefined
): Promise<{ role: string | null; shopId: string | null }> {
  if (!token) return { role: null, shopId: null };
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    return {
      role: typeof payload.role === "string" ? payload.role : null,
      shopId: typeof payload.shopId === "string" ? payload.shopId : null,
    };
  } catch {
    return { role: null, shopId: null };
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (PUBLIC_PATHS.includes(pathname)) {
    return NextResponse.next();
  }

  const matched = ROLE_RULES.find((r) => pathname.startsWith(r.prefix));

  let role: string | null = null;
  let shopId: string | null = null;

  // Prefer the role-scoped cookie matching this route so simultaneous tabs stay isolated
  if (matched) {
    for (const allowedRole of matched.allowedRoles) {
      const cookieName = ROLE_COOKIES[allowedRole];
      const parsed = await readJwtToken(req.cookies.get(cookieName)?.value);
      if (parsed.role === allowedRole) {
        role = parsed.role;
        shopId = parsed.shopId;
        break;
      }
    }
  }

  // Scanning a Food Park Table QR must always prompt customer/user login if no customer cookie exists
  const isTableQrScan =
    pathname === "/menu" && req.nextUrl.searchParams.has("token");

  // Fallback to general session cookie if no matching role-scoped cookie was present
  if (!role && !isTableQrScan) {
    const fallback = await readJwtToken(req.cookies.get(COOKIE_NAME)?.value);
    role = fallback.role;
    shopId = fallback.shopId;
  }

  if (!role) {
    const targetRole = matched?.allowedRoles[0];
    return NextResponse.redirect(
      buildRoleLoginUrl(req, targetRole, {
        error: pathname.startsWith("/admin") ? "unauthorized" : undefined,
      })
    );
  }

  if (matched && !matched.allowedRoles.includes(role)) {
    const targetRole = matched.allowedRoles[0];
    return NextResponse.redirect(
      buildRoleLoginUrl(req, targetRole, {
        denied: role,
        error: "unauthorized",
      })
    );
  }

  // Tenant isolation for /portal/[vendor_id]/* and redirect legacy /vendor
  if (role === "vendor" && pathname === "/vendor") {
    const dest = req.nextUrl.clone();
    dest.pathname = shopId
      ? `/portal/${encodeURIComponent(shopId)}/dashboard`
      : "/signup/vendor";
    return NextResponse.redirect(dest);
  }

  if (pathname.startsWith("/portal")) {
    const routeVendorId = decodeURIComponent(pathname.split("/")[2] || "");
    if (!shopId) {
      return NextResponse.redirect(
        buildRoleLoginUrl(req, "vendor", { error: "unauthorized" })
      );
    }
    // Never silently redirect a cross-stall URL into another vendor's portal; force vendor re-auth
    if (!routeVendorId || routeVendorId !== shopId) {
      return NextResponse.redirect(
        buildRoleLoginUrl(req, "vendor", { error: "unauthorized" })
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)",
  ],
};
