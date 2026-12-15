import { ensureSupabasePool, getMemoryStore } from "@/lib/data-service";
import { hashPassword, verifyPassword } from "@/lib/password";
import { DEFAULT_PARK_ID } from "@/lib/seed";
import type { UserProfileDTO, UserRole } from "@/types/manomay";

export interface RegisteredAuthUser {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  shopId?: string;
  parkId: string;
}

export async function registerAccount(input: {
  role: "customer" | "vendor";
  name: string;
  email: string;
  password: string;
  phone?: string;
  stallName?: string;
  cuisine?: string;
}): Promise<
  | { ok: true; user: RegisteredAuthUser }
  | { ok: false; status: number; error: string }
> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const cleanName = input.name.trim();
  const passwordHash = await hashPassword(input.password);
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
        return { ok: false, status: 409, error: "An account with this email already exists." };
      }

      const userId = `usr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      let shopId: string | undefined;

      if (input.role === "vendor") {
        shopId = `stall-${Date.now().toString(36)}`;
        const resolvedStallName = input.stallName?.trim() || `${cleanName}'s Kitchen`;
        const slugBase = resolvedStallName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        const shopSlug = `${slugBase || "stall"}-${Date.now().toString(36).slice(-4)}`;
        const stallNumber = `STALL-${Math.floor(10 + Math.random() * 89)}`;
        await client.query(
          `INSERT INTO shops (id, park_id, slug, stall_number, name, cuisine, tagline, bio, is_veg_only, is_open, verification_status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, FALSE, TRUE, 'verified')`,
          [
            shopId,
            DEFAULT_PARK_ID,
            shopSlug,
            stallNumber,
            resolvedStallName,
            input.cuisine?.trim() || "Multi-Cuisine",
            "Freshly prepared food-park stall",
            `Independent kitchen operated by ${cleanName}, serving freshly prepared ${input.cuisine?.trim() || "house specialties"}.`,
          ]
        );
      }

      await client.query(
        `INSERT INTO users (id, name, email, password_hash, phone, role, shop_id, park_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          userId,
          cleanName,
          normalizedEmail,
          passwordHash,
          input.phone?.trim() || "",
          input.role,
          shopId ?? null,
          DEFAULT_PARK_ID,
        ]
      );

      await client.query("COMMIT");
      return {
        ok: true,
        user: {
          userId,
          name: cleanName,
          email: normalizedEmail,
          role: input.role,
          shopId,
          parkId: DEFAULT_PARK_ID,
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

  // Fallback demo-memory registration when Postgres is unreachable
  const mem = getMemoryStore();
  if (mem.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return { ok: false, status: 409, error: "An account with this email already exists." };
  }

  const userId = `usr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  let shopId: string | undefined;

  if (input.role === "vendor") {
    shopId = `stall-${Date.now().toString(36)}`;
    const resolvedStallName = input.stallName?.trim() || `${cleanName}'s Kitchen`;
    const slugBase = resolvedStallName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    mem.shops.push({
      id: shopId,
      parkId: DEFAULT_PARK_ID,
      slug: `${slugBase || "stall"}-${Date.now().toString(36).slice(-4)}`,
      stallNumber: `STALL-${Math.floor(10 + Math.random() * 89)}`,
      name: resolvedStallName,
      cuisine: input.cuisine?.trim() || "Multi-Cuisine",
      tagline: "Freshly prepared food-park stall",
      bio: `Independent kitchen operated by ${cleanName}, serving freshly prepared ${input.cuisine?.trim() || "house specialties"}.`,
      isVegOnly: false,
      isOpen: true,
      rushMinutesOffset: 0,
      rating: 4.8,
      commissionPct: 8,
      verificationStatus: "verified",
    });
  }

  const newUser: UserProfileDTO = {
    id: userId,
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
  mem.users.unshift(newUser);
  mem.passwordHashes[normalizedEmail] = passwordHash;

  return {
    ok: true,
    user: {
      userId,
      name: cleanName,
      email: normalizedEmail,
      role: input.role,
      shopId,
      parkId: DEFAULT_PARK_ID,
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
  const pool = await ensureSupabasePool();

  if (pool) {
    const { rows } = await pool.query(
      "SELECT id, name, email, password_hash, role, shop_id, park_id, is_banned FROM users WHERE LOWER(email) = $1 LIMIT 1",
      [normalizedEmail]
    );
    const row = rows[0];
    if (!row || !row.password_hash) {
      return { found: false };
    }
    if (Boolean(row.is_banned)) {
      return { found: true, ok: false, status: 403, error: "This account has been suspended." };
    }
    const valid = await verifyPassword(input.password, String(row.password_hash));
    if (!valid) {
      return { found: true, ok: false, status: 401, error: "Invalid email or password." };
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
        parkId: row.park_id ? String(row.park_id) : DEFAULT_PARK_ID,
      },
    };
  }

  const mem = getMemoryStore();
  const hash = mem.passwordHashes[normalizedEmail];
  const user = mem.users.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (!user || !hash) {
    return { found: false };
  }
  if (user.isBanned) {
    return { found: true, ok: false, status: 403, error: "This account has been suspended." };
  }
  const valid = await verifyPassword(input.password, hash);
  if (!valid) {
    return { found: true, ok: false, status: 401, error: "Invalid email or password." };
  }
  if (user.role !== input.role) {
    return {
      found: true,
      ok: false,
      status: 403,
      error: `Account belongs to the ${user.role} portal, not ${input.role}.`,
    };
  }
  return {
    found: true,
    ok: true,
    user: {
      userId: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      shopId: user.shopId,
      parkId: DEFAULT_PARK_ID,
    },
  };
}
