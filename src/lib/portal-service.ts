import {
  ensureSupabasePool,
  getMemoryStore,
  getShopById,
  hydrateAdminFromStorage,
  hydrateCatalogFromStorage,
  hydrateOrdersFromStorage,
  listOrders,
  listProducts,
  listShops,
  persistAdminToStorage,
  persistCatalogToStorage,
  persistOrdersToStorage,
} from "@/lib/data-service";
import { emitManomayEvent } from "@/lib/events";
import { DEFAULT_PARK_ID } from "@/lib/seed";
import { hashPassword, verifyPassword } from "@/lib/password";
import {
  supabaseCreateUser,
  supabaseListUsers,
  supabaseSetUserBanned,
  supabasePasswordLogin,
} from "@/lib/supabase-auth";
import { normalizeTableCode } from "@/lib/table-session";
import type {
  AuditLogDTO,
  CouponDTO,
  FoodParkDTO,
  OrderDTO,
  ParkAdminDTO,
  PayoutRequestDTO,
  PlatformSettingsDTO,
  ProductDTO,
  PublicParkAdminDTO,
  ReviewDTO,
  ShopDTO,
  UserProfileDTO,
  UserRole,
  VerificationStatus,
} from "@/types/manomay";

export async function appendAuditLog(entry: {
  actorRole: UserRole;
  actorName: string;
  action: string;
  targetId: string;
  details: string;
}): Promise<AuditLogDTO> {
  const log: AuditLogDTO = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ...entry,
    createdAt: new Date().toISOString(),
  };

  const pool = await ensureSupabasePool();
  if (pool) {
    await pool.query(
      `INSERT INTO audit_logs (id, actor_role, actor_name, action, target_id, details)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [log.id, log.actorRole, log.actorName, log.action, log.targetId, log.details]
    );
  } else {
    await hydrateAdminFromStorage();
    const mem = getMemoryStore();
    mem.auditLogs.unshift(log);
    if (mem.auditLogs.length > 100) mem.auditLogs.length = 100;
    await persistAdminToStorage();
  }
  return log;
}

// ==========================================
// 1. CONSUMER / USER DASHBOARD FUNCTIONS
// ==========================================

export async function getUserProfile(
  userId = "usr-customer",
  fallback?: { name?: string; email?: string }
): Promise<UserProfileDTO> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = await pool.query("SELECT * FROM users WHERE id = $1 LIMIT 1", [
      userId,
    ]);
    if (rows[0]) {
      const r = rows[0];
      return {
        id: String(r.id),
        name: String(r.name),
        email: String(r.email),
        phone: String(r.phone ?? ""),
        role: r.role as UserRole,
        savedAddress: String(r.saved_address ?? ""),
        dietaryPreference: (r.dietary_preference as UserProfileDTO["dietaryPreference"]) ?? "all",
        loyaltyPoints: Number(r.loyalty_points ?? 250),
        isBanned: Boolean(r.is_banned),
        shopId: r.shop_id ? String(r.shop_id) : undefined,
        createdAt: r.created_at
          ? new Date(String(r.created_at)).toISOString()
          : new Date().toISOString(),
      };
    }
  }
  await hydrateCatalogFromStorage();
  const mem = getMemoryStore();
  const existing = mem.users.find((u) => u.id === userId);
  if (existing) return existing;
  return {
    id: userId,
    name: fallback?.name || "Diner Account",
    email: fallback?.email || "",
    phone: "",
    role: "customer",
    savedAddress: "",
    dietaryPreference: "all",
    loyaltyPoints: 0,
    isBanned: false,
    createdAt: new Date().toISOString(),
  };
}

export async function updateUserProfile(
  userId: string,
  patch: Partial<Pick<UserProfileDTO, "name" | "phone" | "savedAddress" | "dietaryPreference">>,
  fallback?: { name?: string; email?: string }
): Promise<UserProfileDTO> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const current = await getUserProfile(userId, fallback);
    const next = {
      name: patch.name ?? current.name,
      phone: patch.phone ?? current.phone,
      savedAddress: patch.savedAddress ?? current.savedAddress,
      dietaryPreference: patch.dietaryPreference ?? current.dietaryPreference,
    };
    await pool.query(
      `INSERT INTO users (id, name, email, phone, role, saved_address, dietary_preference, loyalty_points)
       VALUES ($1,$2,$3,$4,'customer',$5,$6,250)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         phone = EXCLUDED.phone,
         saved_address = EXCLUDED.saved_address,
         dietary_preference = EXCLUDED.dietary_preference`,
      [
        userId,
        next.name,
        fallback?.email || `${userId}@manomay.in`,
        next.phone,
        next.savedAddress,
        next.dietaryPreference,
      ]
    );
    return { ...current, ...next };
  }

  await hydrateCatalogFromStorage(true);
  const mem = getMemoryStore();
  let user = mem.users.find((u) => u.id === userId);
  if (user) {
    Object.assign(user, patch);
  } else {
    user = {
      id: userId,
      name: patch.name || fallback?.name || "Diner Account",
      email: fallback?.email || "",
      phone: patch.phone ?? "",
      role: "customer",
      savedAddress: patch.savedAddress ?? "",
      dietaryPreference: patch.dietaryPreference ?? "all",
      loyaltyPoints: 250,
      isBanned: false,
      createdAt: new Date().toISOString(),
    };
    mem.users.unshift(user);
  }
  await persistCatalogToStorage();
  return { ...user };
}

export async function getWishlistProductIds(userId = "usr-customer"): Promise<string[]> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = await pool.query(
      "SELECT product_id FROM wishlists WHERE user_id = $1",
      [userId]
    );
    return rows.map((r) => String(r.product_id));
  }
  await hydrateCatalogFromStorage();
  return getMemoryStore().wishlists[userId] ?? [];
}

export async function toggleWishlistItem(
  userId: string,
  productId: string
): Promise<string[]> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = await pool.query(
      "SELECT 1 FROM wishlists WHERE user_id = $1 AND product_id = $2",
      [userId, productId]
    );
    if (rows[0]) {
      await pool.query(
        "DELETE FROM wishlists WHERE user_id = $1 AND product_id = $2",
        [userId, productId]
      );
    } else {
      await pool.query(
        "INSERT INTO wishlists (user_id, product_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
        [userId, productId]
      );
    }
    return getWishlistProductIds(userId);
  }

  await hydrateCatalogFromStorage(true);
  const mem = getMemoryStore();
  const list = mem.wishlists[userId] ?? [];
  const exists = list.includes(productId);
  mem.wishlists[userId] = exists
    ? list.filter((id) => id !== productId)
    : [...list, productId];
  await persistCatalogToStorage();
  return mem.wishlists[userId];
}

export async function cancelCustomerOrder(
  orderId: string,
  userId?: string
): Promise<{ ok: true; order: OrderDTO } | { ok: false; error: string }> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = await pool.query("SELECT * FROM orders WHERE id = $1 LIMIT 1", [
      orderId,
    ]);
    const ord = rows[0];
    if (!ord) return { ok: false, error: "Order not found" };
    if (userId && ord.user_id && String(ord.user_id) !== userId) {
      return {
        ok: false,
        error: "Forbidden: you can only cancel your own orders.",
      };
    }
    if (ord.status !== "placed") {
      return {
        ok: false,
        error: `Cannot cancel once kitchen status is "${ord.status}".`,
      };
    }
    const { rows: updated } = await pool.query(
      "UPDATE orders SET status = 'cancelled', payment_status = 'refunded', updated_at = NOW() WHERE id = $1 RETURNING *",
      [orderId]
    );
    const r = updated[0];
    emitManomayEvent({
      type: "order_updated",
      payload: {
        id: `notif-${Date.now()}`,
        parkId: String(r.park_id),
        tableNumber: String(r.table_number),
        orderId,
        kotCode: String(r.kot_code),
        shopName: String(r.shop_name),
        stallNumber: String(r.stall_number),
        status: "cancelled",
        message: `${r.kot_code} cancelled by diner — instant refund initiated.`,
        createdAt: new Date().toISOString(),
      },
    });
    return {
      ok: true,
      order: {
        id: String(r.id),
        kotCode: String(r.kot_code),
        orderGroupId: String(r.order_group_id),
        receiptCode: String(r.receipt_code),
        parkId: String(r.park_id),
        shopId: String(r.shop_id),
        shopName: String(r.shop_name),
        stallNumber: String(r.stall_number),
        tableNumber: String(r.table_number),
        items: Array.isArray(r.items) ? r.items : [],
        subtotal: Number(r.subtotal),
        gstAmount: Number(r.gst_amount),
        platformFee: Number(r.platform_fee),
        totalAmount: Number(r.total_amount),
        status: "cancelled",
        paymentStatus: "refunded",
        pickupMode: r.pickup_mode,
        estimatedReadyMinutes: Number(r.estimated_ready_minutes),
        fireDelayMinutes: Number(r.fire_delay_minutes),
        fireAt: new Date(String(r.fire_at)).toISOString(),
        createdAt: new Date(String(r.created_at)).toISOString(),
        updatedAt: new Date().toISOString(),
      },
    };
  }

  await hydrateOrdersFromStorage(true);
  const mem = getMemoryStore();
  const ord = mem.orders.find((o) => o.id === orderId);
  if (!ord) return { ok: false, error: "Order not found" };
  if (userId && ord.userId !== userId) {
    return {
      ok: false,
      error: "Forbidden: you can only cancel your own orders.",
    };
  }
  if (ord.status !== "placed") {
    return {
      ok: false,
      error: `Cannot cancel once kitchen status is "${ord.status}".`,
    };
  }
  ord.status = "cancelled";
  ord.paymentStatus = "refunded";
  ord.updatedAt = new Date().toISOString();
  await persistOrdersToStorage();
  return { ok: true, order: { ...ord } };
}

export async function listReviews(includeHidden = false): Promise<ReviewDTO[]> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = await pool.query(
      includeHidden
        ? "SELECT * FROM reviews ORDER BY created_at DESC"
        : "SELECT * FROM reviews WHERE is_hidden = FALSE ORDER BY created_at DESC"
    );
    return rows.map((r) => ({
      id: String(r.id),
      parkId: String(r.park_id),
      shopId: String(r.shop_id),
      productId: String(r.product_id),
      productName: String(r.product_name),
      userId: String(r.user_id),
      userName: String(r.user_name),
      orderId: r.order_id ? String(r.order_id) : undefined,
      rating: Number(r.rating),
      comment: String(r.comment ?? ""),
      isFlagged: Boolean(r.is_flagged),
      isHidden: Boolean(r.is_hidden),
      createdAt: new Date(String(r.created_at)).toISOString(),
    }));
  }
  await hydrateCatalogFromStorage();
  return getMemoryStore().reviews.filter((r) => (includeHidden ? true : !r.isHidden));
}

export async function submitProductReview(input: {
  userId: string;
  userName: string;
  productId: string;
  productName: string;
  shopId: string;
  orderId?: string;
  rating: number;
  comment: string;
}): Promise<ReviewDTO> {
  const review: ReviewDTO = {
    id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    parkId: DEFAULT_PARK_ID,
    shopId: input.shopId,
    productId: input.productId,
    productName: input.productName,
    userId: input.userId,
    userName: input.userName,
    orderId: input.orderId,
    rating: Math.max(1, Math.min(5, Math.round(input.rating))),
    comment: input.comment.trim(),
    isFlagged: false,
    isHidden: false,
    createdAt: new Date().toISOString(),
  };

  const pool = await ensureSupabasePool();
  if (pool) {
    await pool.query(
      `INSERT INTO reviews (id, park_id, shop_id, product_id, product_name, user_id, user_name, order_id, rating, comment)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        review.id,
        review.parkId,
        review.shopId,
        review.productId,
        review.productName,
        review.userId,
        review.userName,
        review.orderId ?? null,
        review.rating,
        review.comment,
      ]
    );
  } else {
    await hydrateCatalogFromStorage(true);
    getMemoryStore().reviews.unshift(review);
    await persistCatalogToStorage();
  }
  return review;
}

// ==========================================
// 2. VENDOR PORTAL FUNCTIONS
// ==========================================

export async function createVendorProduct(input: {
  shopId: string;
  name: string;
  description?: string;
  category: string;
  price: number;
  stockCount?: number;
  isVeg: boolean;
  estimatedPrepMinutes?: number;
  imageUrl?: string;
}): Promise<ProductDTO> {
  const cleanImageUrl = input.imageUrl?.trim() || undefined;
  const pool = await ensureSupabasePool();
  if (!pool) {
    await hydrateCatalogFromStorage(true);
  }
  const shop = await getShopById(input.shopId);
  const resolvedParkId = shop?.parkId || DEFAULT_PARK_ID;

  const product: ProductDTO = {
    id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    parkId: resolvedParkId,
    shopId: input.shopId,
    name: input.name.trim(),
    description: input.description?.trim() || "Freshly prepared at stall counter.",
    category: input.category.trim() || "Specials",
    price: Math.round(input.price),
    stockCount: input.stockCount ?? 50,
    isVeg: input.isVeg,
    isAvailable: true,
    estimatedPrepMinutes: input.estimatedPrepMinutes ?? 10,
    spiceLevel: "medium",
    isJainAvailable: false,
    modifiers: [],
    tags: [input.category.toLowerCase(), input.isVeg ? "veg" : "non-veg"],
    imageUrl: cleanImageUrl,
    verifiedByVendor: true,
    isFlagged: false,
    isHidden: false,
  };

  if (pool) {
    await pool.query(
      `INSERT INTO products (id, park_id, shop_id, name, description, category, price, stock_count, is_veg, is_available, estimated_prep_minutes, spice_level, is_jain_available, modifiers, tags, image_url, verified_by_vendor)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb,$15::jsonb,$16,$17)`,
      [
        product.id,
        product.parkId,
        product.shopId,
        product.name,
        product.description,
        product.category,
        product.price,
        product.stockCount ?? 50,
        product.isVeg,
        product.isAvailable,
        product.estimatedPrepMinutes,
        "medium",
        false,
        "[]",
        JSON.stringify(product.tags ?? []),
        cleanImageUrl ?? "",
        true,
      ]
    );
  } else {
    getMemoryStore().products.unshift(product);
    await persistCatalogToStorage();
  }
  return product;
}

export async function updateVendorProduct(
  productId: string,
  patch: Partial<Pick<ProductDTO, "name" | "price" | "stockCount" | "category" | "isVeg" | "isAvailable" | "imageUrl">>
): Promise<ProductDTO | null> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const existing = (await listProducts({ parkId: "all", includeUnavailable: true })).find(
      (p) => p.id === productId
    );
    if (!existing) return null;
    const next = { ...existing, ...patch };
    await pool.query(
      `UPDATE products SET name = $2, price = $3, stock_count = $4, category = $5, is_veg = $6, is_available = $7, image_url = $8 WHERE id = $1`,
      [
        productId,
        next.name,
        next.price,
        next.stockCount ?? 50,
        next.category,
        next.isVeg,
        next.isAvailable,
        next.imageUrl ?? "",
      ]
    );
    return next;
  }

  await hydrateCatalogFromStorage(true);
  const prod = getMemoryStore().products.find((p) => p.id === productId);
  if (!prod) return null;
  Object.assign(prod, patch);
  await persistCatalogToStorage();
  return { ...prod };
}

export async function deleteVendorProduct(productId: string): Promise<boolean> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const res = await pool.query("DELETE FROM products WHERE id = $1", [productId]);
    return (res.rowCount ?? 0) > 0;
  }
  await hydrateCatalogFromStorage(true);
  const mem = getMemoryStore();
  const before = mem.products.length;
  mem.products = mem.products.filter((p) => p.id !== productId);
  if (mem.products.length < before) {
    await persistCatalogToStorage();
    return true;
  }
  return false;
}

export async function listCoupons(shopId?: string): Promise<CouponDTO[]> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } =
      shopId && shopId !== "all"
        ? await pool.query(
            "SELECT * FROM coupons WHERE shop_id = $1 OR shop_id = 'all' ORDER BY code ASC",
            [shopId]
          )
        : await pool.query("SELECT * FROM coupons ORDER BY code ASC");
    return rows.map((r) => ({
      id: String(r.id),
      shopId: String(r.shop_id),
      code: String(r.code),
      type: r.type as CouponDTO["type"],
      value: Number(r.value),
      minOrder: Number(r.min_order),
      usageLimit: Number(r.usage_limit),
      usedCount: Number(r.used_count),
      active: Boolean(r.active),
      expiresAt: new Date(String(r.expires_at)).toISOString(),
    }));
  }
  await hydrateCatalogFromStorage();
  return getMemoryStore().coupons.filter((c) =>
    !shopId || shopId === "all" ? true : c.shopId === shopId || c.shopId === "all"
  );
}

export async function createCoupon(input: {
  shopId: string;
  code: string;
  type: "percentage" | "fixed";
  value: number;
  minOrder: number;
  usageLimit: number;
}): Promise<CouponDTO> {
  const coupon: CouponDTO = {
    id: `cpn-${Date.now()}`,
    shopId: input.shopId,
    code: input.code.trim().toUpperCase(),
    type: input.type,
    value: input.value,
    minOrder: input.minOrder,
    usageLimit: input.usageLimit,
    usedCount: 0,
    active: true,
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString(),
  };

  const pool = await ensureSupabasePool();
  if (pool) {
    await pool.query(
      `INSERT INTO coupons (id, shop_id, code, type, value, min_order, usage_limit, used_count, active, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,0,TRUE,$8)`,
      [
        coupon.id,
        coupon.shopId,
        coupon.code,
        coupon.type,
        coupon.value,
        coupon.minOrder,
        coupon.usageLimit,
        coupon.expiresAt,
      ]
    );
  } else {
    await hydrateCatalogFromStorage(true);
    getMemoryStore().coupons.unshift(coupon);
    await persistCatalogToStorage();
  }
  return coupon;
}

export async function toggleCouponActive(
  id: string,
  active: boolean,
  expectedShopId?: string
): Promise<boolean> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const res = expectedShopId
      ? await pool.query(
          "UPDATE coupons SET active = $2 WHERE id = $1 AND shop_id = $3",
          [id, active, expectedShopId]
        )
      : await pool.query("UPDATE coupons SET active = $2 WHERE id = $1", [id, active]);
    return (res.rowCount ?? 0) > 0;
  }
  await hydrateCatalogFromStorage(true);
  const c = getMemoryStore().coupons.find((x) => x.id === id);
  if (!c) return false;
  if (expectedShopId && c.shopId !== expectedShopId) return false;
  c.active = active;
  await persistCatalogToStorage();
  return true;
}

export async function listPayoutRequests(shopId?: string): Promise<PayoutRequestDTO[]> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } =
      shopId && shopId !== "all"
        ? await pool.query(
            "SELECT * FROM payout_requests WHERE shop_id = $1 ORDER BY created_at DESC",
            [shopId]
          )
        : await pool.query("SELECT * FROM payout_requests ORDER BY created_at DESC");
    return rows.map((r) => ({
      id: String(r.id),
      shopId: String(r.shop_id),
      shopName: String(r.shop_name),
      amount: Number(r.amount),
      destination: String(r.destination),
      status: r.status as PayoutRequestDTO["status"],
      createdAt: new Date(String(r.created_at)).toISOString(),
    }));
  }
  await hydrateOrdersFromStorage();
  return getMemoryStore().payouts.filter((p) =>
    !shopId || shopId === "all" ? true : p.shopId === shopId
  );
}

export async function getVendorLedgerSummary(shopId: string): Promise<{
  settledGross: number;
  commissionDeducted: number;
  alreadyWithdrawn: number;
  availableBalance: number;
}> {
  const [orders, shops, payouts] = await Promise.all([
    listOrders({ shopId: shopId === "all" ? undefined : shopId }),
    listShops("all"),
    listPayoutRequests(shopId),
  ]);

  const shopMap = new Map(shops.map((s) => [s.id, s]));
  let settledGross = 0;
  let commissionDeducted = 0;

  for (const ord of orders) {
    if (ord.status === "cancelled" || ord.paymentStatus !== "paid") continue;
    const commPct = shopMap.get(ord.shopId)?.commissionPct ?? 8;
    settledGross += ord.subtotal;
    commissionDeducted += Math.round(ord.subtotal * (commPct / 100));
  }

  const alreadyWithdrawn = payouts.reduce((sum, p) => sum + p.amount, 0);
  const availableBalance = Math.max(0, settledGross - commissionDeducted - alreadyWithdrawn);

  return { settledGross, commissionDeducted, alreadyWithdrawn, availableBalance };
}

export async function createPayoutRequest(input: {
  shopId: string;
  shopName: string;
  amount: number;
  destination: string;
}): Promise<{ ok: true; payout: PayoutRequestDTO } | { ok: false; error: string }> {
  const ledger = await getVendorLedgerSummary(input.shopId);
  if (input.amount <= 0) {
    return { ok: false, error: "Withdrawal amount must be positive." };
  }
  if (input.amount > ledger.availableBalance) {
    return {
      ok: false,
      error: `Requested ₹${input.amount} exceeds available balance ₹${ledger.availableBalance}.`,
    };
  }

  const payout: PayoutRequestDTO = {
    id: `payreq-${Date.now()}`,
    shopId: input.shopId,
    shopName: input.shopName,
    amount: Math.round(input.amount),
    destination: input.destination.trim(),
    status: "pending",
    createdAt: new Date().toISOString(),
  };

  const pool = await ensureSupabasePool();
  if (pool) {
    await pool.query(
      `INSERT INTO payout_requests (id, shop_id, shop_name, amount, destination, status)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        payout.id,
        payout.shopId,
        payout.shopName,
        payout.amount,
        payout.destination,
        payout.status,
      ]
    );
  } else {
    await hydrateOrdersFromStorage(true);
    getMemoryStore().payouts.unshift(payout);
    await persistOrdersToStorage();
  }

  await appendAuditLog({
    actorRole: "vendor",
    actorName: input.shopName,
    action: "PAYOUT_REQUESTED",
    targetId: payout.id,
    details: `Requested ₹${payout.amount} to ${payout.destination}`,
  });

  return { ok: true, payout };
}

// ==========================================
// 3. ADMIN CONTROL CENTER FUNCTIONS
// ==========================================

export async function listAllUsers(): Promise<UserProfileDTO[]> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = await pool.query("SELECT * FROM users ORDER BY created_at DESC");
    if (rows.length > 0) {
      return rows.map((r) => ({
        id: String(r.id),
        name: String(r.name),
        email: String(r.email),
        phone: String(r.phone ?? ""),
        role: r.role as UserRole,
        savedAddress: String(r.saved_address ?? ""),
        dietaryPreference:
          (r.dietary_preference as UserProfileDTO["dietaryPreference"]) ?? "all",
        loyaltyPoints: Number(r.loyalty_points ?? 0),
        isBanned: Boolean(r.is_banned),
        shopId: r.shop_id ? String(r.shop_id) : undefined,
        createdAt: new Date(String(r.created_at)).toISOString(),
      }));
    }
  }

  const [, sbUsers] = await Promise.all([
    hydrateAdminFromStorage(),
    supabaseListUsers(),
  ]);
  const mem = getMemoryStore();
  const bannedSet = new Set(mem.bannedUserIds);
  const byEmail = new Map<string, UserProfileDTO>();

  for (const u of mem.users) {
    byEmail.set(u.email.toLowerCase(), {
      ...u,
      isBanned: u.isBanned || bannedSet.has(u.id),
    });
  }
  for (const u of sbUsers) {
    byEmail.set(u.email.toLowerCase(), {
      ...u,
      isBanned: u.isBanned || bannedSet.has(u.id),
    });
  }

  return Array.from(byEmail.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

export async function toggleUserBan(
  userId: string,
  isBanned: boolean,
  actorName: string
): Promise<void> {
  const pool = await ensureSupabasePool();
  if (pool) {
    await pool.query("UPDATE users SET is_banned = $2 WHERE id = $1", [userId, isBanned]);
  } else {
    await hydrateAdminFromStorage(true);
    const mem = getMemoryStore();
    const u = mem.users.find((x) => x.id === userId);
    if (u) u.isBanned = isBanned;
    const nextBanned = new Set(mem.bannedUserIds);
    if (isBanned) nextBanned.add(userId);
    else nextBanned.delete(userId);
    mem.bannedUserIds = Array.from(nextBanned);
    await Promise.all([
      persistAdminToStorage(),
      supabaseSetUserBanned(userId, isBanned),
    ]);
  }
  await appendAuditLog({
    actorRole: "super-admin",
    actorName,
    action: isBanned ? "USER_BANNED" : "USER_UNBANNED",
    targetId: userId,
    details: isBanned ? "Suspended account access" : "Restored account access",
  });
}

export async function updateVendorVerification(
  shopId: string,
  status: VerificationStatus,
  actorName: string
): Promise<ShopDTO | null> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = await pool.query(
      "UPDATE shops SET verification_status = $2, is_open = $3 WHERE id = $1 RETURNING *",
      [shopId, status, status === "verified"]
    );
    await appendAuditLog({
      actorRole: "super-admin",
      actorName,
      action: "VENDOR_VERIFICATION_UPDATED",
      targetId: shopId,
      details: `Set verificationStatus = ${status}`,
    });
    if (!rows[0]) return null;
    const r = rows[0];
    return {
      id: String(r.id),
      parkId: String(r.park_id),
      stallNumber: String(r.stall_number),
      name: String(r.name),
      cuisine: String(r.cuisine),
      tagline: String(r.tagline ?? ""),
      isVegOnly: Boolean(r.is_veg_only),
      isOpen: Boolean(r.is_open),
      rushMinutesOffset: Number(r.rush_minutes_offset ?? 0),
      rating: Number(r.rating ?? 4.6),
      commissionPct: Number(r.commission_pct ?? 8),
      verificationStatus: status,
    };
  }

  await hydrateCatalogFromStorage(true);
  const shop = getMemoryStore().shops.find((s) => s.id === shopId);
  if (!shop) return null;
  shop.verificationStatus = status;
  shop.isOpen = status === "verified";
  await persistCatalogToStorage();
  await appendAuditLog({
    actorRole: "super-admin",
    actorName,
    action: "VENDOR_VERIFICATION_UPDATED",
    targetId: shopId,
    details: `Set verificationStatus = ${status}`,
  });
  return { ...shop };
}

export async function moderateReview(
  reviewId: string,
  action: "approve" | "hide",
  actorName: string
): Promise<void> {
  const isHidden = action === "hide";
  const pool = await ensureSupabasePool();
  if (pool) {
    await pool.query(
      "UPDATE reviews SET is_hidden = $2, is_flagged = FALSE WHERE id = $1",
      [reviewId, isHidden]
    );
  } else {
    await hydrateCatalogFromStorage(true);
    const rev = getMemoryStore().reviews.find((r) => r.id === reviewId);
    if (rev) {
      rev.isHidden = isHidden;
      rev.isFlagged = false;
      await persistCatalogToStorage();
    }
  }
  await appendAuditLog({
    actorRole: "super-admin",
    actorName,
    action: action === "hide" ? "REVIEW_HIDDEN" : "REVIEW_APPROVED",
    targetId: reviewId,
    details: `Moderation action: ${action}`,
  });
}

export async function getPlatformSettings(): Promise<PlatformSettingsDTO> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = await pool.query(
      "SELECT platform_fee_pct FROM food_parks WHERE id = $1 LIMIT 1",
      [DEFAULT_PARK_ID]
    );
    if (rows[0]) {
      return {
        ...getMemoryStore().settings,
        platformFeePct: Number(rows[0].platform_fee_pct ?? 2.5),
      };
    }
  }
  await hydrateAdminFromStorage();
  return { ...getMemoryStore().settings };
}

export async function updatePlatformSettings(
  patch: Partial<PlatformSettingsDTO>,
  actorName: string
): Promise<PlatformSettingsDTO> {
  await hydrateAdminFromStorage(true);
  const mem = getMemoryStore();
  mem.settings = { ...mem.settings, ...patch };
  if (typeof patch.platformFeePct === "number" && mem.parks[0]) {
    mem.parks[0].platformFeePct = patch.platformFeePct;
  }
  const pool = await ensureSupabasePool();
  if (pool && typeof patch.platformFeePct === "number") {
    await pool.query("UPDATE food_parks SET platform_fee_pct = $2 WHERE id = $1", [
      DEFAULT_PARK_ID,
      patch.platformFeePct,
    ]);
  } else if (!pool) {
    await persistAdminToStorage();
  }
  await appendAuditLog({
    actorRole: "super-admin",
    actorName,
    action: "PLATFORM_SETTINGS_UPDATED",
    targetId: DEFAULT_PARK_ID,
    details: JSON.stringify(patch),
  });
  return { ...mem.settings };
}

export async function listAuditLogs(): Promise<AuditLogDTO[]> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = await pool.query(
      "SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 50"
    );
    if (rows.length > 0) {
      return rows.map((r) => ({
        id: String(r.id),
        actorRole: r.actor_role as UserRole,
        actorName: String(r.actor_name),
        action: String(r.action),
        targetId: String(r.target_id),
        details: String(r.details),
        createdAt: new Date(String(r.created_at)).toISOString(),
      }));
    }
  }
  await hydrateAdminFromStorage();
  return getMemoryStore().auditLogs;
}

export async function exportDatabaseSnapshot(actorName: string) {
  const [shops, products, orders, reviews, coupons, payouts, settings] =
    await Promise.all([
      listShops(),
      listProducts({ includeUnavailable: true }),
      listOrders(),
      listReviews(true),
      listCoupons(),
      listPayoutRequests(),
      getPlatformSettings(),
    ]);

  const timestamp = new Date().toISOString();
  getMemoryStore().settings.lastBackupAt = timestamp;
  await persistAdminToStorage();
  await appendAuditLog({
    actorRole: "super-admin",
    actorName,
    action: "DB_BACKUP_EXPORTED",
    targetId: DEFAULT_PARK_ID,
    details: `Exported ${shops.length} stalls, ${products.length} products, ${orders.length} orders`,
  });

  return {
    version: "manomay-backup-v1",
    exportedAt: timestamp,
    counts: {
      shops: shops.length,
      products: products.length,
      orders: orders.length,
      reviews: reviews.length,
      coupons: coupons.length,
      payouts: payouts.length,
    },
    data: { shops, products, orders, reviews, coupons, payouts, settings },
  };
}

export async function restoreDatabaseSnapshot(
  snapshot: {
    version?: string;
    data?: {
      shops?: ShopDTO[];
      products?: ProductDTO[];
      orders?: OrderDTO[];
      reviews?: ReviewDTO[];
      coupons?: CouponDTO[];
      payouts?: PayoutRequestDTO[];
      settings?: PlatformSettingsDTO;
    };
  },
  actorName: string
): Promise<{ counts: Record<string, number> }> {
  await Promise.all([
    hydrateCatalogFromStorage(true),
    hydrateOrdersFromStorage(true),
    hydrateAdminFromStorage(true),
  ]);

  const mem = getMemoryStore();
  const data = snapshot.data ?? {};
  if (Array.isArray(data.shops)) mem.shops = data.shops;
  if (Array.isArray(data.products)) mem.products = data.products;
  if (Array.isArray(data.orders)) mem.orders = data.orders;
  if (Array.isArray(data.reviews)) mem.reviews = data.reviews;
  if (Array.isArray(data.coupons)) mem.coupons = data.coupons;
  if (Array.isArray(data.payouts)) mem.payouts = data.payouts;
  if (data.settings) mem.settings = { ...mem.settings, ...data.settings };

  await Promise.all([
    persistCatalogToStorage(),
    persistOrdersToStorage(),
    persistAdminToStorage(),
  ]);

  const counts = {
    shops: mem.shops.length,
    products: mem.products.length,
    orders: mem.orders.length,
    reviews: mem.reviews.length,
    coupons: mem.coupons.length,
    payouts: mem.payouts.length,
  };

  await appendAuditLog({
    actorRole: "super-admin",
    actorName,
    action: "DB_RESTORE_EXECUTED",
    targetId: snapshot.version || "manomay-backup-v1",
    details: `Restored ${counts.shops} stalls, ${counts.products} dishes, ${counts.orders} orders`,
  });

  return { counts };
}

export async function listParkTables(parkId = DEFAULT_PARK_ID): Promise<string[]> {
  await hydrateAdminFromStorage();
  const mem = getMemoryStore();
  const list =
    mem.tablesByPark[parkId] ??
    (parkId === DEFAULT_PARK_ID ? mem.tables : ["TBL-01", "TBL-02", "TBL-04", "TBL-08"]);
  return [...list];
}

export async function addParkTables(
  input: { parkId?: string; tableInput?: string; batchCount?: number },
  actorName: string
): Promise<string[]> {
  const parkId = input.parkId || DEFAULT_PARK_ID;
  await hydrateAdminFromStorage(true);
  const mem = getMemoryStore();
  const current =
    mem.tablesByPark[parkId] ??
    (parkId === DEFAULT_PARK_ID ? mem.tables : ["TBL-01", "TBL-02", "TBL-04", "TBL-08"]);
  const set = new Set(current.map((t) => normalizeTableCode(t)));
  const added: string[] = [];

  if (input.tableInput?.trim()) {
    const raw = input.tableInput.trim();
    const rangeMatch = raw.match(/^(\d+)\s*[-:]\s*(\d+)$/);
    if (rangeMatch) {
      const start = Math.max(1, Number(rangeMatch[1]));
      const end = Math.min(200, Math.max(start, Number(rangeMatch[2])));
      for (let i = start; i <= end; i++) {
        const code = normalizeTableCode(String(i));
        if (!set.has(code)) {
          set.add(code);
          added.push(code);
        }
      }
    } else {
      for (const part of raw.split(",")) {
        const trimmed = part.trim();
        if (!trimmed) continue;
        const code = normalizeTableCode(trimmed);
        if (!set.has(code)) {
          set.add(code);
          added.push(code);
        }
      }
    }
  } else if (typeof input.batchCount === "number" && input.batchCount > 0) {
    const count = Math.min(50, Math.round(input.batchCount));
    let n = 1;
    let remaining = count;
    while (remaining > 0 && n <= 300) {
      const code = normalizeTableCode(String(n));
      if (!set.has(code)) {
        set.add(code);
        added.push(code);
        remaining--;
      }
      n++;
    }
  }

  const nextTables = Array.from(set).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true })
  );
  mem.tablesByPark[parkId] = nextTables;
  if (parkId === DEFAULT_PARK_ID) {
    mem.tables = nextTables;
  }
  const parkObj = mem.parks.find((p) => p.id === parkId);
  if (parkObj) {
    parkObj.activeTables = nextTables.length;
  }
  await persistAdminToStorage();

  if (added.length > 0) {
    await appendAuditLog({
      actorRole: "super-admin",
      actorName,
      action: "TABLES_ADDED",
      targetId: `${parkId}: ${added.join(", ")}`,
      details: `Added ${added.length} table(s) to ${parkObj?.name || parkId}: ${added.join(", ")}`,
    });
  }
  return [...nextTables];
}

export async function removeParkTable(
  tableCode: string,
  actorName: string,
  parkId = DEFAULT_PARK_ID
): Promise<string[]> {
  await hydrateAdminFromStorage(true);
  const mem = getMemoryStore();
  const normalized = normalizeTableCode(tableCode);
  const current =
    mem.tablesByPark[parkId] ?? (parkId === DEFAULT_PARK_ID ? mem.tables : []);
  const nextTables = current.filter((t) => normalizeTableCode(t) !== normalized);
  mem.tablesByPark[parkId] = nextTables;
  if (parkId === DEFAULT_PARK_ID) {
    mem.tables = nextTables;
  }
  const parkObj = mem.parks.find((p) => p.id === parkId);
  if (parkObj) {
    parkObj.activeTables = nextTables.length;
  }
  await persistAdminToStorage();
  await appendAuditLog({
    actorRole: "super-admin",
    actorName,
    action: "TABLE_REMOVED",
    targetId: `${parkId}: ${normalized}`,
    details: `Removed table ${normalized} from ${parkObj?.name || parkId}`,
  });
  return [...nextTables];
}

export async function createFoodPark(
  input: {
    name: string;
    city: string;
    address: string;
    gstNumber?: string;
    platformFeePct?: number;
  },
  actorName: string
): Promise<FoodParkDTO> {
  await hydrateAdminFromStorage(true);
  const mem = getMemoryStore();
  const slugBase = input.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const suffix = Date.now().toString(36).slice(-4);
  const id = `park-${slugBase || "zone"}-${suffix}`;
  const defaultTables = ["TBL-01", "TBL-02", "TBL-04", "TBL-08"];
  const park: FoodParkDTO = {
    id,
    slug: `${slugBase || "food-park"}-${suffix}`,
    name: input.name.trim(),
    city: input.city.trim(),
    address: input.address.trim(),
    gstNumber: input.gstNumber?.trim() || "29AABCM4091K1Z8",
    platformFeePct:
      typeof input.platformFeePct === "number"
        ? input.platformFeePct
        : mem.settings.platformFeePct,
    activeTables: defaultTables.length,
  };
  mem.parks.push(park);
  mem.tablesByPark[park.id] = defaultTables;
  await persistAdminToStorage();
  await appendAuditLog({
    actorRole: "super-admin",
    actorName,
    action: "FOOD_PARK_CREATED",
    targetId: park.id,
    details: `Created Food Park "${park.name}" (${park.city})`,
  });
  return { ...park };
}

export async function updateFoodPark(
  parkId: string,
  patch: Partial<Pick<FoodParkDTO, "name" | "city" | "address" | "gstNumber" | "platformFeePct">>,
  actorName: string
): Promise<FoodParkDTO | null> {
  await hydrateAdminFromStorage(true);
  const mem = getMemoryStore();
  const park = mem.parks.find((p) => p.id === parkId);
  if (!park) return null;

  if (patch.name?.trim()) park.name = patch.name.trim();
  if (patch.city?.trim()) park.city = patch.city.trim();
  if (patch.address?.trim()) park.address = patch.address.trim();
  if (patch.gstNumber?.trim()) park.gstNumber = patch.gstNumber.trim();
  if (typeof patch.platformFeePct === "number") {
    park.platformFeePct = patch.platformFeePct;
  }

  for (const admin of mem.parkAdmins) {
    if (admin.parkId === park.id) {
      admin.parkName = park.name;
    }
  }

  await persistAdminToStorage();
  await appendAuditLog({
    actorRole: "super-admin",
    actorName,
    action: "FOOD_PARK_UPDATED",
    targetId: park.id,
    details: `Updated Food Park "${park.name}" (${park.city})`,
  });
  return { ...park };
}

export async function toggleParkTvBoard(
  parkId: string,
  enabled: boolean,
  actorName: string
): Promise<FoodParkDTO | null> {
  await hydrateAdminFromStorage(true);
  const mem = getMemoryStore();
  const park = mem.parks.find((p) => p.id === parkId);
  if (!park) return null;

  park.tvBoardEnabled = enabled;
  await persistAdminToStorage();
  await appendAuditLog({
    actorRole: "super-admin",
    actorName,
    action: enabled ? "TV_BOARD_ENABLED" : "TV_BOARD_DISABLED",
    targetId: park.id,
    details: `${enabled ? "Connected" : "Disabled"} Hall TV Token Board for "${park.name}"`,
  });
  return { ...park, tvBoardEnabled: park.tvBoardEnabled !== false };
}

export async function deleteFoodPark(
  parkId: string,
  actorName: string
): Promise<{ ok: true; parks: FoodParkDTO[] } | { ok: false; status: number; error: string }> {
  if (parkId === DEFAULT_PARK_ID) {
    return {
      ok: false,
      status: 400,
      error: "Cannot delete the primary flagship Food Park.",
    };
  }

  await hydrateAdminFromStorage(true);
  const mem = getMemoryStore();
  const target = mem.parks.find((p) => p.id === parkId);
  if (!target) {
    return { ok: false, status: 404, error: "Food Park not found." };
  }
  if (mem.parks.length <= 1) {
    return {
      ok: false,
      status: 400,
      error: "At least one Food Park must remain active.",
    };
  }

  mem.parks = mem.parks.filter((p) => p.id !== parkId);
  delete mem.tablesByPark[parkId];
  const disabledAdminIds: string[] = [];
  for (const admin of mem.parkAdmins) {
    if (admin.parkId === parkId) {
      admin.active = false;
      disabledAdminIds.push(admin.id);
    }
  }
  await Promise.all([
    persistAdminToStorage(),
    ...disabledAdminIds.map((id) => supabaseSetUserBanned(id, true)),
  ]);
  await appendAuditLog({
    actorRole: "super-admin",
    actorName,
    action: "FOOD_PARK_DELETED",
    targetId: parkId,
    details: `Deleted Food Park "${target.name}" and disabled assigned park admins`,
  });

  return { ok: true, parks: mem.parks.map((p) => ({ ...p })) };
}

export async function listParkAdmins(): Promise<PublicParkAdminDTO[]> {
  await hydrateAdminFromStorage();
  return getMemoryStore().parkAdmins.map(({ passwordHash: _hash, ...rest }) => rest);
}

export async function createParkAdmin(
  input: {
    name: string;
    email: string;
    password: string;
    mfaCode: string;
    parkId: string;
  },
  actorName: string
): Promise<
  | { ok: true; admin: PublicParkAdminDTO }
  | { ok: false; status: number; error: string }
> {
  await hydrateAdminFromStorage(true);
  const mem = getMemoryStore();
  const normalizedEmail = input.email.trim().toLowerCase();
  const cleanName = input.name.trim();
  const cleanPassword = input.password.trim();
  const cleanMfa = input.mfaCode.trim();
  const ownerEmail = (process.env.ADMIN_EMAIL || "superadmin@manomay.in")
    .trim()
    .toLowerCase();

  if (cleanPassword.length < 6) {
    return {
      ok: false,
      status: 400,
      error: "Password must be at least 6 characters for Supabase Auth.",
    };
  }
  if (normalizedEmail === ownerEmail) {
    return {
      ok: false,
      status: 409,
      error: "Cannot overwrite the primary Manomay Owner email.",
    };
  }
  if (mem.parkAdmins.some((a) => a.email.toLowerCase() === normalizedEmail)) {
    return {
      ok: false,
      status: 409,
      error: "A Food Park Admin with this email already exists.",
    };
  }
  const park = mem.parks.find((p) => p.id === input.parkId);
  if (!park) {
    return { ok: false, status: 404, error: "Selected Food Park not found." };
  }

  // Register Park Admin directly in Supabase Auth for unified single authentication
  const sbSignup = await supabaseCreateUser({
    email: normalizedEmail,
    password: cleanPassword,
    name: cleanName,
    role: "super-admin",
    isOwner: false,
    assignedParkId: park.id,
    parkId: park.id,
    parkName: park.name,
    mfaCode: cleanMfa,
  });
  if (!sbSignup.skipped && !sbSignup.ok) {
    return { ok: false, status: sbSignup.status, error: sbSignup.error };
  }

  const resolvedId =
    !sbSignup.skipped && sbSignup.ok
      ? sbSignup.user.userId
      : `padm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

  const passwordHash = await hashPassword(cleanPassword);
  const record: ParkAdminDTO = {
    id: resolvedId,
    name: cleanName,
    email: normalizedEmail,
    passwordHash,
    mfaCode: cleanMfa,
    parkId: park.id,
    parkName: park.name,
    active: true,
    createdAt: new Date().toISOString(),
    createdBy: actorName,
  };
  mem.parkAdmins.unshift(record);
  await persistAdminToStorage();
  await appendAuditLog({
    actorRole: "super-admin",
    actorName,
    action: "PARK_ADMIN_CREATED",
    targetId: record.id,
    details: `Registered ${record.email} in Supabase Auth as Admin for "${park.name}"`,
  });

  const { passwordHash: _hash, ...safe } = record;
  return { ok: true, admin: safe };
}

export async function toggleParkAdminActive(
  adminId: string,
  active: boolean,
  actorName: string
): Promise<PublicParkAdminDTO | null> {
  await hydrateAdminFromStorage(true);
  const mem = getMemoryStore();
  const target = mem.parkAdmins.find((a) => a.id === adminId);
  if (!target) return null;
  target.active = active;
  await Promise.all([
    persistAdminToStorage(),
    supabaseSetUserBanned(target.id, !active),
  ]);
  await appendAuditLog({
    actorRole: "super-admin",
    actorName,
    action: active ? "PARK_ADMIN_ACTIVATED" : "PARK_ADMIN_DISABLED",
    targetId: target.id,
    details: `${active ? "Activated" : "Disabled"} Park Admin ${target.email} (${target.parkName})`,
  });
  const { passwordHash: _hash, ...safe } = target;
  return safe;
}

export async function authenticateParkAdmin(input: {
  email: string;
  password: string;
  mfaPin: string;
}): Promise<
  | { found: false }
  | { found: true; ok: true; admin: PublicParkAdminDTO }
  | { found: true; ok: false; status: number; error: string }
> {
  const normalized = input.email.trim().toLowerCase();
  const cleanPassword = input.password.trim();
  const cleanMfa = input.mfaPin.trim();

  // 1. Authenticate against Supabase Auth first (unified single auth)
  const [sbLogin] = await Promise.all([
    supabasePasswordLogin({
      email: normalized,
      password: cleanPassword,
      expectedRole: "super-admin",
    }),
    hydrateAdminFromStorage(true),
  ]);
  const mem = getMemoryStore();

  if (sbLogin.found) {
    if (!sbLogin.ok) {
      return {
        found: true,
        ok: false,
        status: sbLogin.status,
        error: sbLogin.error,
      };
    }

    const sbUser = sbLogin.user;
    if (sbUser.isOwner) {
      return { found: false };
    }

    const record = mem.parkAdmins.find(
      (a) => a.id === sbUser.userId || a.email.toLowerCase() === normalized
    );
    if (record && !record.active) {
      return {
        found: true,
        ok: false,
        status: 403,
        error: "This Food Park Admin account has been disabled by the Owner.",
      };
    }

    const assignedParkId = record?.parkId || sbUser.assignedParkId;
    const park = assignedParkId
      ? mem.parks.find((p) => p.id === assignedParkId)
      : undefined;
    if (!park) {
      return {
        found: true,
        ok: false,
        status: 403,
        error: "Assigned Food Park is not active or no longer exists.",
      };
    }

    const expectedMfa = (
      record?.mfaCode ||
      sbUser.mfaCode ||
      process.env.ADMIN_MFA_CODE ||
      "908108"
    ).trim();
    if (cleanMfa !== expectedMfa) {
      return {
        found: true,
        ok: false,
        status: 401,
        error: "Invalid Admin MFA Auth Code.",
      };
    }

    return {
      found: true,
      ok: true,
      admin: {
        id: sbUser.userId,
        name: sbUser.name || record?.name || normalized.split("@")[0],
        email: sbUser.email,
        mfaCode: expectedMfa,
        parkId: park.id,
        parkName: park.name,
        active: true,
        createdAt: record?.createdAt || new Date().toISOString(),
        createdBy: record?.createdBy || "Manomay Owner",
      },
    };
  }

  // 2. Fallback & auto-migration for pre-Supabase Park Admin records in admin.json
  const record = mem.parkAdmins.find(
    (a) => a.email.toLowerCase() === normalized
  );
  if (!record) return { found: false };
  if (!record.active) {
    return {
      found: true,
      ok: false,
      status: 403,
      error: "This Food Park Admin account has been disabled by the Owner.",
    };
  }
  if (cleanMfa !== record.mfaCode.trim()) {
    return {
      found: true,
      ok: false,
      status: 401,
      error: "Invalid Admin MFA Auth Code.",
    };
  }
  const valid = await verifyPassword(cleanPassword, record.passwordHash);
  if (!valid) {
    return {
      found: true,
      ok: false,
      status: 401,
      error: "Invalid Admin email or password.",
    };
  }

  const park = mem.parks.find((p) => p.id === record.parkId);
  if (!park) {
    return {
      found: true,
      ok: false,
      status: 403,
      error: "Assigned Food Park is not active or no longer exists.",
    };
  }

  // Silently migrate legacy Park Admin into Supabase Auth on verified login
  const migrated = await supabaseCreateUser({
    email: normalized,
    password: cleanPassword,
    name: record.name,
    role: "super-admin",
    isOwner: false,
    assignedParkId: park.id,
    parkId: park.id,
    parkName: park.name,
    mfaCode: record.mfaCode,
  });
  if (!migrated.skipped && migrated.ok) {
    record.id = migrated.user.userId;
    await persistAdminToStorage();
  }

  const { passwordHash: _hash, ...safe } = record;
  return {
    found: true,
    ok: true,
    admin: { ...safe, parkName: park.name },
  };
}
