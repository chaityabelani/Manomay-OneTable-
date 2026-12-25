import {
  ensureSupabasePool,
  getMemoryStore,
  getShopById,
  hydrateCatalogFromStorage,
  listFoodParks,
  listShops,
  persistCatalogToStorage,
} from "@/lib/data-service";
import { hashPassword, verifyPassword } from "@/lib/password";
import {
  supabaseCreateUser,
  supabasePasswordLogin,
} from "@/lib/supabase-auth";
import { DEFAULT_PARK_ID } from "@/lib/seed";
import type { ShopDTO, UserProfileDTO, UserRole } from "@/types/manomay";

export interface RegisteredAuthUser {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  shopId?: string;
  shopName?: string;
  shopSlug?: string;
  stallNumber?: string;
  cuisine?: string;
  parkId: string;
}

export async function resolveVendorShopForLogin(
  email?: string,
  requestedShopId?: string
): Promise<ShopDTO | null> {
  if (requestedShopId && requestedShopId !== "auto") {
    const explicit = await getShopById(requestedShopId);
    if (explicit) return explicit;
  }

  const shops = await listShops("all");
  if (email) {
    const lower = email.trim().toLowerCase();
    const localPart = lower.split("@")[0] || lower;

    // Match by explicit shopId or slug or stall name tokens in the login email
    const matched = shops.find((s) => {
      const idMatch = localPart.includes(s.id.toLowerCase());
      const slugMatch = s.slug
        ? localPart.includes(s.slug.toLowerCase()) ||
          s.slug
            .toLowerCase()
            .split("-")
            .some((token) => token.length >= 4 && localPart.includes(token))
        : false;
      const nameTokenMatch = s.name
        .toLowerCase()
        .split(/\s+/)
        .some((word) => word.length >= 4 && localPart.includes(word));
      return idMatch || slugMatch || nameTokenMatch;
    });
    if (matched) return matched;
  }

  return shops[0] ?? null;
}

export async function registerAccount(input: {
  role: "customer" | "vendor";
  name: string;
  email: string;
  password: string;
  phone?: string;
  stallName?: string;
  cuisine?: string;
  parkId?: string;
}): Promise<
  | { ok: true; user: RegisteredAuthUser }
  | { ok: false; status: number; error: string }
> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const cleanName = input.name.trim();
  const passwordHash = await hashPassword(input.password);

  const parks = await listFoodParks();
  const requestedPark = input.parkId
    ? parks.find((p) => p.id === input.parkId)
    : undefined;
  if (input.role === "vendor" && input.parkId && !requestedPark) {
    return {
      ok: false,
      status: 400,
      error: "Selected Food Park was not found.",
    };
  }
  const resolvedParkId = requestedPark?.id || parks[0]?.id || DEFAULT_PARK_ID;

  // Precompute stall identity for vendor registrations so Supabase Auth metadata & local/DB stay synced
  let shopId: string | undefined;
  let shopName: string | undefined;
  let shopSlug: string | undefined;
  let stallNumber: string | undefined;
  let resolvedCuisine: string | undefined;

  if (input.role === "vendor") {
    shopId = `stall-${Date.now().toString(36)}`;
    shopName = input.stallName?.trim() || `${cleanName}'s Kitchen`;
    const slugBase = shopName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    shopSlug = `${slugBase || "stall"}-${Date.now().toString(36).slice(-4)}`;
    stallNumber = `STALL-${Math.floor(10 + Math.random() * 89)}`;
    resolvedCuisine = input.cuisine?.trim() || "Multi-Cuisine";
  }

  // Register inside Supabase Auth when service role key is configured
  const sbSignup = await supabaseCreateUser({
    email: normalizedEmail,
    password: input.password,
    name: cleanName,
    role: input.role,
    phone: input.phone,
    shopId,
    shopName,
    shopSlug,
    stallNumber,
    cuisine: resolvedCuisine,
    parkId: resolvedParkId,
  });
  if (!sbSignup.skipped && !sbSignup.ok) {
    return { ok: false, status: sbSignup.status, error: sbSignup.error };
  }

  const resolvedUserId =
    !sbSignup.skipped && sbSignup.ok
      ? sbSignup.user.userId
      : `usr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  const pool = await ensureSupabasePool();

  if (pool) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const existing = await client.query(
        "SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1",
        [normalizedEmail]
      );
      if (existing.rows.length > 0) {
        await client.query("ROLLBACK");
        return {
          ok: false,
          status: 409,
          error: "An account with this email already exists.",
        };
      }

      if (input.role === "vendor" && shopId && shopName && shopSlug && stallNumber) {
        await client.query(
          `INSERT INTO shops (id, park_id, slug, stall_number, name, cuisine, tagline, bio, is_veg_only, is_open, verification_status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, FALSE, TRUE, 'verified')`,
          [
            shopId,
            resolvedParkId,
            shopSlug,
            stallNumber,
            shopName,
            resolvedCuisine || "Multi-Cuisine",
            "Freshly prepared food-park stall",
            `Independent kitchen operated by ${cleanName}, serving freshly prepared ${resolvedCuisine || "house specialties"}.`,
          ]
        );
      }

      await client.query(
        `INSERT INTO users (id, name, email, password_hash, phone, role, shop_id, park_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          resolvedUserId,
          cleanName,
          normalizedEmail,
          passwordHash,
          input.phone?.trim() || "",
          input.role,
          shopId ?? null,
          resolvedParkId,
        ]
      );

      await client.query("COMMIT");
      return {
        ok: true,
        user: {
          userId: resolvedUserId,
          name: cleanName,
          email: normalizedEmail,
          role: input.role,
          shopId,
          shopName,
          shopSlug,
          stallNumber,
          cuisine: resolvedCuisine,
          parkId: resolvedParkId,
        },
      };
    } catch (err) {
      await client.query("ROLLBACK");
      console.error("[registerAccount] DB error:", err);
      return { ok: false, status: 500, error: "Failed to register account." };
    } finally {
      client.release();
    }
  }

  // Fallback demo-memory registration when Postgres pool is unavailable
  await hydrateCatalogFromStorage(true);
  const mem = getMemoryStore();
  if (sbSignup.skipped && mem.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return {
      ok: false,
      status: 409,
      error: "An account with this email already exists.",
    };
  }

  if (input.role === "vendor" && shopId && shopName && shopSlug && stallNumber) {
    mem.shops.push({
      id: shopId,
      parkId: resolvedParkId,
      slug: shopSlug,
      stallNumber,
      name: shopName,
      cuisine: resolvedCuisine || "Multi-Cuisine",
      tagline: "Freshly prepared food-park stall",
      bio: `Independent kitchen operated by ${cleanName}, serving freshly prepared ${resolvedCuisine || "house specialties"}.`,
      isVegOnly: false,
      isOpen: true,
      rushMinutesOffset: 0,
      rating: 4.8,
      commissionPct: 8,
      verificationStatus: "verified",
    });
  }

  const newUser: UserProfileDTO = {
    id: resolvedUserId,
    name: cleanName,
    email: normalizedEmail,
    phone: input.phone?.trim() || "",
    role: input.role,
    savedAddress: "",
    dietaryPreference: "all",
    loyaltyPoints: input.role === "customer" ? 250 : 0,
    isBanned: false,
    shopId,
    createdAt: new Date().toISOString(),
  };
  if (!mem.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    mem.users.unshift(newUser);
  }
  mem.passwordHashes[normalizedEmail] = passwordHash;
  if (input.role === "vendor") {
    await persistCatalogToStorage();
  }

  return {
    ok: true,
    user: {
      userId: resolvedUserId,
      name: cleanName,
      email: normalizedEmail,
      role: input.role,
      shopId,
      shopName,
      shopSlug,
      stallNumber,
      cuisine: resolvedCuisine,
      parkId: resolvedParkId,
    },
  };
}

export async function authenticateRegisteredUser(input: {
  role: UserRole;
  email: string;
  password: string;
}): Promise<
  | { found: false }
  | { found: true; ok: true; user: RegisteredAuthUser }
  | { found: true; ok: false; status: number; error: string }
> {
  const normalizedEmail = input.email.trim().toLowerCase();

  // 1. Authenticate against Supabase Auth first when configured
  const sbLogin = await supabasePasswordLogin({
    email: normalizedEmail,
    password: input.password,
    expectedRole: input.role,
  });
  if (sbLogin.found) {
    if (!sbLogin.ok) {
      return { found: true, ok: false, status: sbLogin.status, error: sbLogin.error };
    }
    const liveShop = sbLogin.user.shopId
      ? await getShopById(sbLogin.user.shopId)
      : null;
    return {
      found: true,
      ok: true,
      user: {
        ...sbLogin.user,
        shopName: liveShop?.name || sbLogin.user.shopName,
        shopSlug: liveShop?.slug || sbLogin.user.shopSlug,
        stallNumber: liveShop?.stallNumber || sbLogin.user.stallNumber,
        cuisine: liveShop?.cuisine || sbLogin.user.cuisine,
        parkId: liveShop?.parkId || sbLogin.user.parkId,
      },
    };
  }

  const pool = await ensureSupabasePool();

  if (pool) {
    const { rows } = await pool.query(
      `SELECT u.id, u.name, u.email, u.password_hash, u.role, u.shop_id, u.park_id, u.is_banned,
              s.name AS shop_name, s.slug AS shop_slug, s.stall_number, s.cuisine, s.park_id AS shop_park_id
       FROM users u
       LEFT JOIN shops s ON s.id = u.shop_id
       WHERE LOWER(u.email) = $1 LIMIT 1`,
      [normalizedEmail]
    );
    const row = rows[0];
    if (!row || !row.password_hash) {
      return { found: false };
    }
    if (Boolean(row.is_banned)) {
      return {
        found: true,
        ok: false,
        status: 403,
        error: "This account has been suspended.",
      };
    }
    const valid = await verifyPassword(input.password, String(row.password_hash));
    if (!valid) {
      return {
        found: true,
        ok: false,
        status: 401,
        error: "Invalid email or password.",
      };
    }
    if (String(row.role) !== input.role) {
      return {
        found: true,
        ok: false,
        status: 403,
        error: `Account belongs to the ${String(row.role)} portal, not ${input.role}.`,
      };
    }
    return {
      found: true,
      ok: true,
      user: {
        userId: String(row.id),
        name: String(row.name),
        email: String(row.email),
        role: row.role as UserRole,
        shopId: row.shop_id ? String(row.shop_id) : undefined,
        shopName: row.shop_name ? String(row.shop_name) : undefined,
        shopSlug: row.shop_slug ? String(row.shop_slug) : undefined,
        stallNumber: row.stall_number ? String(row.stall_number) : undefined,
        cuisine: row.cuisine ? String(row.cuisine) : undefined,
        parkId: row.shop_park_id
          ? String(row.shop_park_id)
          : row.park_id
            ? String(row.park_id)
            : DEFAULT_PARK_ID,
      },
    };
  }

  await hydrateCatalogFromStorage();
  const mem = getMemoryStore();
  const hash = mem.passwordHashes[normalizedEmail];
  const user = mem.users.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (!user || !hash) {
    return { found: false };
  }
  if (user.isBanned) {
    return {
      found: true,
      ok: false,
      status: 403,
      error: "This account has been suspended.",
    };
  }
  const valid = await verifyPassword(input.password, hash);
  if (!valid) {
    return {
      found: true,
      ok: false,
      status: 401,
      error: "Invalid email or password.",
    };
  }
  if (user.role !== input.role) {
    return {
      found: true,
      ok: false,
      status: 403,
      error: `Account belongs to the ${user.role} portal, not ${input.role}.`,
    };
  }
  const shop = user.shopId
    ? mem.shops.find((s) => s.id === user.shopId)
    : undefined;
  return {
    found: true,
    ok: true,
    user: {
      userId: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      shopId: user.shopId,
      shopName: shop?.name,
      shopSlug: shop?.slug,
      stallNumber: shop?.stallNumber,
      cuisine: shop?.cuisine,
      parkId: shop?.parkId || DEFAULT_PARK_ID,
    },
  };
}
