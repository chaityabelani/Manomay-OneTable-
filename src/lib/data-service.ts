import type { Pool } from "pg";
import { getPool, SCHEMA_DDL } from "@/lib/db";
import {
  loadAdminStateFromSupabase,
  loadCatalogFromSupabase,
  loadOrdersFromSupabase,
  saveAdminStateToSupabase,
  saveCatalogToSupabase,
  saveOrdersToSupabase,
} from "@/lib/supabase-state";
import {
  DEFAULT_PARK_ID,
  SEED_AUDIT_LOGS,
  SEED_COUPONS,
  SEED_NOTIFICATIONS,
  SEED_ORDER_GROUPS,
  SEED_ORDERS,
  SEED_PARK,
  SEED_PAYOUTS,
  SEED_PRODUCTS,
  SEED_REVIEWS,
  SEED_SHOPS,
  SEED_USERS,
  SEED_WISHLIST_PRODUCT_IDS,
} from "@/lib/seed";
import { emitManomayEvent } from "@/lib/events";
import { normalizeTableCode, verifyTableToken } from "@/lib/table-session";
import type {
  AuditLogDTO,
  CouponDTO,
  FoodParkDTO,
  NotificationDTO,
  OrderDTO,
  OrderGroupDTO,
  OrderLineItem,
  OrderStatus,
  ParkAdminDTO,
  PaymentStatus,
  PayoutRequestDTO,
  PickupMode,
  PlatformSettingsDTO,
  ProductDTO,
  ReviewDTO,
  SettlementMode,
  SharedTabItem,
  ShopDTO,
  TableSessionDTO,
  UserProfileDTO,
  VendorInquiryDTO,
  VerificationStatus,
} from "@/types/manomay";

export interface MemoryStore {
  seeded: boolean;
  parks: FoodParkDTO[];
  shops: ShopDTO[];
  products: ProductDTO[];
  orderGroups: OrderGroupDTO[];
  orders: OrderDTO[];
  tableSessions: TableSessionDTO[];
  notifications: NotificationDTO[];
  users: UserProfileDTO[];
  wishlists: Record<string, string[]>;
  reviews: ReviewDTO[];
  coupons: CouponDTO[];
  payouts: PayoutRequestDTO[];
  auditLogs: AuditLogDTO[];
  inquiries: VendorInquiryDTO[];
  settings: PlatformSettingsDTO;
  bannedUserIds: string[];
  tables: string[];
  tablesByPark: Record<string, string[]>;
  parkAdmins: ParkAdminDTO[];
  passwordHashes: Record<string, string>;
  receiptSeq: number;
}

declare global {
  // eslint-disable-next-line no-var
  var _manomayMemory: MemoryStore | undefined;
}

export function getMemoryStore(): MemoryStore {
  if (!global._manomayMemory) {
    global._manomayMemory = {
      seeded: true,
      parks: [{ ...SEED_PARK }],
      shops: SEED_SHOPS.map((s) => ({ ...s, verificationStatus: "verified" as VerificationStatus })),
      products: SEED_PRODUCTS.map((p) => ({ ...p, stockCount: 45, isFlagged: false, isHidden: false })),
      orderGroups: SEED_ORDER_GROUPS.map((g) => ({ ...g })),
      orders: SEED_ORDERS.map((o) => ({ ...o, items: [...o.items] })),
      tableSessions: [],
      notifications: SEED_NOTIFICATIONS.map((n) => ({ ...n })),
      users: SEED_USERS.map((u) => ({ ...u })),
      wishlists: {},
      reviews: SEED_REVIEWS.map((r) => ({ ...r })),
      coupons: SEED_COUPONS.map((c) => ({ ...c })),
      payouts: SEED_PAYOUTS.map((p) => ({ ...p })),
      auditLogs: SEED_AUDIT_LOGS.map((a) => ({ ...a })),
      inquiries: [],
      settings: {
        platformFeePct: 2.5,
        loyaltyPointsPer100Inr: 10,
        maintenanceMode: false,
      },
      bannedUserIds: [],
      tables: ["TBL-01", "TBL-04", "TBL-08", "TBL-12", "TBL-16", "TBL-20"],
      tablesByPark: {
        [DEFAULT_PARK_ID]: ["TBL-01", "TBL-04", "TBL-08", "TBL-12", "TBL-16", "TBL-20"],
      },
      parkAdmins: [],
      passwordHashes: {},
      receiptSeq: 411,
    };
  }
  return global._manomayMemory;
}

let pgSeedPromise: Promise<Pool | null> | null = null;
let lastSupabaseError: string | null = null;
let pgRetryAfter = 0;

export function getLastSupabaseError(): string | null {
  return lastSupabaseError;
}

export async function hydrateCatalogFromStorage(forceFresh = false): Promise<void> {
  const remote = await loadCatalogFromSupabase(forceFresh);
  if (!remote) return;
  const mem = getMemoryStore();
  mem.shops = remote.shops;
  mem.products = remote.products;
  mem.coupons = remote.coupons;
  mem.reviews = remote.reviews;
  mem.inquiries = remote.inquiries;
  if (Array.isArray(remote.users)) {
    mem.users = remote.users;
  }
  if (remote.wishlists && typeof remote.wishlists === "object") {
    mem.wishlists = remote.wishlists;
  }
}

export async function persistCatalogToStorage(): Promise<void> {
  const mem = getMemoryStore();
  await saveCatalogToSupabase({
    shops: mem.shops,
    products: mem.products,
    coupons: mem.coupons,
    reviews: mem.reviews,
    inquiries: mem.inquiries,
    users: mem.users,
    wishlists: mem.wishlists,
  });
}

export async function hydrateOrdersFromStorage(forceFresh = false): Promise<void> {
  const remote = await loadOrdersFromSupabase(forceFresh);
  if (!remote) return;
  const mem = getMemoryStore();
  mem.orders = remote.orders;
  mem.orderGroups = remote.orderGroups;
  mem.notifications = remote.notifications;
  mem.payouts = remote.payouts;
  mem.receiptSeq = remote.receiptSeq || 411;
}

export async function persistOrdersToStorage(): Promise<void> {
  const mem = getMemoryStore();
  await saveOrdersToSupabase({
    orders: mem.orders,
    orderGroups: mem.orderGroups,
    notifications: mem.notifications,
    payouts: mem.payouts,
    receiptSeq: mem.receiptSeq,
  });
}

export async function hydrateAdminFromStorage(forceFresh = false): Promise<void> {
  const remote = await loadAdminStateFromSupabase(forceFresh);
  if (!remote) return;
  const mem = getMemoryStore();
  if (Array.isArray(remote.auditLogs)) mem.auditLogs = remote.auditLogs;
  if (remote.settings) mem.settings = remote.settings;
  if (Array.isArray(remote.bannedUserIds)) mem.bannedUserIds = remote.bannedUserIds;
  if (Array.isArray(remote.tables)) mem.tables = remote.tables;
  if (remote.tablesByPark && typeof remote.tablesByPark === "object") {
    mem.tablesByPark = remote.tablesByPark;
  } else if (Array.isArray(remote.tables)) {
    mem.tablesByPark = { ...mem.tablesByPark, [DEFAULT_PARK_ID]: remote.tables };
  }
  if (Array.isArray(remote.parks) && remote.parks.length > 0) {
    mem.parks = remote.parks;
  }
  if (Array.isArray(remote.parkAdmins)) {
    mem.parkAdmins = remote.parkAdmins;
  }
}

export async function persistAdminToStorage(): Promise<void> {
  const mem = getMemoryStore();
  await saveAdminStateToSupabase({
    auditLogs: mem.auditLogs,
    settings: mem.settings,
    bannedUserIds: mem.bannedUserIds,
    tables: mem.tables,
    tablesByPark: mem.tablesByPark,
    parks: mem.parks,
    parkAdmins: mem.parkAdmins,
  });
}

export async function ensureSupabasePool(): Promise<Pool | null> {
  const pool = getPool();
  if (!pool) return null;

  if (global._pgSchemaReady) return pool;
  if (Date.now() < pgRetryAfter) return null;

  if (!pgSeedPromise) {
    pgSeedPromise = (async () => {
      let client: Awaited<ReturnType<Pool["connect"]>> | null = null;
      try {
        client = await pool.connect();
        await client.query(SCHEMA_DDL);
        const { rows } = await client.query<{ cnt: string }>(
          "SELECT COUNT(*)::text AS cnt FROM food_parks"
        );
        if (Number(rows[0]?.cnt ?? 0) === 0) {
          await client.query("BEGIN");
          await client.query(
            `INSERT INTO food_parks (id, slug, name, city, address, gst_number, platform_fee_pct, active_tables)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (id) DO NOTHING`,
            [
              SEED_PARK.id,
              SEED_PARK.slug,
              SEED_PARK.name,
              SEED_PARK.city,
              SEED_PARK.address,
              SEED_PARK.gstNumber,
              SEED_PARK.platformFeePct,
              SEED_PARK.activeTables,
            ]
          );

          for (const s of SEED_SHOPS) {
            await client.query(
              `INSERT INTO shops (id, park_id, stall_number, name, cuisine, tagline, is_veg_only, is_open, rush_minutes_offset, rating, commission_pct)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT (id) DO NOTHING`,
              [
                s.id,
                s.parkId,
                s.stallNumber,
                s.name,
                s.cuisine,
                s.tagline,
                s.isVegOnly,
                s.isOpen,
                s.rushMinutesOffset,
                s.rating,
                s.commissionPct,
              ]
            );
          }

          for (const p of SEED_PRODUCTS) {
            await client.query(
              `INSERT INTO products (id, park_id, shop_id, name, description, category, price, is_veg, is_available, estimated_prep_minutes, spice_level, is_jain_available, modifiers, tags, verified_by_vendor)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14::jsonb,$15) ON CONFLICT (id) DO NOTHING`,
              [
                p.id,
                p.parkId,
                p.shopId,
                p.name,
                p.description,
                p.category,
                p.price,
                p.isVeg,
                p.isAvailable,
                p.estimatedPrepMinutes,
                p.spiceLevel ?? "medium",
                Boolean(p.isJainAvailable),
                JSON.stringify(p.modifiers ?? []),
                JSON.stringify(p.tags ?? []),
                p.verifiedByVendor,
              ]
            );
          }

          for (const g of SEED_ORDER_GROUPS) {
            await client.query(
              `INSERT INTO order_groups (id, receipt_code, park_id, table_number, session_id, diner_names, pickup_mode, settlement_mode, subtotal, gst_amount, platform_fee, grand_total, payment_status, payment_id, order_ids)
               VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb) ON CONFLICT (id) DO NOTHING`,
              [
                g.id,
                g.receiptCode,
                g.parkId,
                g.tableNumber,
                g.sessionId ?? null,
                JSON.stringify(g.dinerNames),
                g.pickupMode,
                g.settlementMode,
                g.subtotal,
                g.gstAmount,
                g.platformFee,
                g.grandTotal,
                g.paymentStatus,
                g.paymentId ?? null,
                JSON.stringify(g.orderIds),
              ]
            );
          }

          for (const o of SEED_ORDERS) {
            await client.query(
              `INSERT INTO orders (id, kot_code, order_group_id, receipt_code, park_id, shop_id, shop_name, stall_number, table_number, session_id, items, subtotal, gst_amount, platform_fee, total_amount, status, payment_status, payment_id, pickup_mode, estimated_ready_minutes, fire_delay_minutes, fire_at)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22) ON CONFLICT (id) DO NOTHING`,
              [
                o.id,
                o.kotCode,
                o.orderGroupId,
                o.receiptCode,
                o.parkId,
                o.shopId,
                o.shopName,
                o.stallNumber,
                o.tableNumber,
                o.sessionId ?? null,
                JSON.stringify(o.items),
                o.subtotal,
                o.gstAmount,
                o.platformFee,
                o.totalAmount,
                o.status,
                o.paymentStatus,
                o.paymentId ?? null,
                o.pickupMode,
                o.estimatedReadyMinutes,
                o.fireDelayMinutes,
                o.fireAt,
              ]
            );
          }

          for (const n of SEED_NOTIFICATIONS) {
            await client.query(
              `INSERT INTO notifications (id, park_id, table_number, order_id, kot_code, shop_name, stall_number, status, message)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (id) DO NOTHING`,
              [
                n.id,
                n.parkId,
                n.tableNumber,
                n.orderId,
                n.kotCode,
                n.shopName,
                n.stallNumber,
                n.status,
                n.message,
              ]
            );
          }
          await client.query("COMMIT");
        }
        global._pgSchemaReady = true;
        lastSupabaseError = null;
        return pool;
      } catch (err) {
        if (client) {
          try {
            await client.query("ROLLBACK");
          } catch {
            // Ignore rollback error
          }
        }
        pgSeedPromise = null;
        pgRetryAfter = Date.now() + 120_000;
        lastSupabaseError = err instanceof Error ? err.message : String(err);
        console.error("[Manomay Supabase] Connection/seed error, falling back safely:", lastSupabaseError);
        return null;
      } finally {
        if (client) {
          client.release();
        }
      }
    })();
  }

  return pgSeedPromise;
}

function rowToPark(r: Record<string, unknown>): FoodParkDTO {
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    city: String(r.city),
    address: String(r.address),
    gstNumber: String(r.gst_number),
    platformFeePct: Number(r.platform_fee_pct ?? 2.5),
    activeTables: Number(r.active_tables ?? 24),
  };
}

function rowToShop(r: Record<string, unknown>): ShopDTO {
  const name = String(r.name);
  const fallbackSlug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return {
    id: String(r.id),
    parkId: String(r.park_id),
    slug: r.slug ? String(r.slug) : fallbackSlug || String(r.id),
    stallNumber: String(r.stall_number),
    name,
    cuisine: String(r.cuisine),
    tagline: String(r.tagline ?? ""),
    bio: String(r.bio ?? ""),
    logoUrl: r.logo_url ? String(r.logo_url) : undefined,
    bannerUrl: r.banner_url ? String(r.banner_url) : undefined,
    isVegOnly: Boolean(r.is_veg_only),
    isOpen: Boolean(r.is_open),
    rushMinutesOffset: Number(r.rush_minutes_offset ?? 0),
    rating: Number(r.rating ?? 4.6),
    commissionPct: Number(r.commission_pct ?? 8),
    verificationStatus: (r.verification_status as VerificationStatus) ?? "verified",
  };
}

function rowToProduct(r: Record<string, unknown>): ProductDTO {
  return {
    id: String(r.id),
    parkId: String(r.park_id),
    shopId: String(r.shop_id),
    name: String(r.name),
    description: String(r.description ?? ""),
    category: String(r.category),
    price: Number(r.price),
    stockCount: Number(r.stock_count ?? 50),
    isVeg: Boolean(r.is_veg),
    isAvailable: Boolean(r.is_available),
    estimatedPrepMinutes: Number(r.estimated_prep_minutes ?? 10),
    spiceLevel: (r.spice_level as ProductDTO["spiceLevel"]) ?? "medium",
    isJainAvailable: Boolean(r.is_jain_available),
    modifiers: Array.isArray(r.modifiers) ? (r.modifiers as ProductDTO["modifiers"]) : [],
    tags: Array.isArray(r.tags) ? (r.tags as string[]) : [],
    imageUrl: r.image_url ? String(r.image_url) : undefined,
    verifiedByVendor: Boolean(r.verified_by_vendor ?? true),
    isFlagged: Boolean(r.is_flagged ?? false),
    isHidden: Boolean(r.is_hidden ?? false),
  };
}

function rowToOrder(r: Record<string, unknown>): OrderDTO {
  return {
    id: String(r.id),
    kotCode: String(r.kot_code),
    orderGroupId: String(r.order_group_id),
    receiptCode: String(r.receipt_code),
    parkId: String(r.park_id),
    shopId: String(r.shop_id),
    shopName: String(r.shop_name),
    stallNumber: String(r.stall_number),
    tableNumber: String(r.table_number),
    sessionId: r.session_id ? String(r.session_id) : undefined,
    userId: r.user_id ? String(r.user_id) : undefined,
    items: Array.isArray(r.items) ? (r.items as OrderLineItem[]) : [],
    subtotal: Number(r.subtotal),
    gstAmount: Number(r.gst_amount),
    platformFee: Number(r.platform_fee),
    totalAmount: Number(r.total_amount),
    status: r.status as OrderStatus,
    paymentStatus: r.payment_status as PaymentStatus,
    paymentId: r.payment_id ? String(r.payment_id) : undefined,
    pickupMode: (r.pickup_mode as PickupMode) ?? "together",
    estimatedReadyMinutes: Number(r.estimated_ready_minutes ?? 10),
    fireDelayMinutes: Number(r.fire_delay_minutes ?? 0),
    fireAt: r.fire_at ? new Date(String(r.fire_at)).toISOString() : new Date().toISOString(),
    createdAt: r.created_at ? new Date(String(r.created_at)).toISOString() : new Date().toISOString(),
    updatedAt: r.updated_at ? new Date(String(r.updated_at)).toISOString() : new Date().toISOString(),
  };
}

function rowToOrderGroup(r: Record<string, unknown>): OrderGroupDTO {
  return {
    id: String(r.id),
    receiptCode: String(r.receipt_code),
    parkId: String(r.park_id),
    tableNumber: String(r.table_number),
    sessionId: r.session_id ? String(r.session_id) : undefined,
    userId: r.user_id ? String(r.user_id) : undefined,
    dinerNames: Array.isArray(r.diner_names) ? (r.diner_names as string[]) : [],
    pickupMode: (r.pickup_mode as PickupMode) ?? "together",
    settlementMode: (r.settlement_mode as SettlementMode) ?? "single_host",
    subtotal: Number(r.subtotal),
    gstAmount: Number(r.gst_amount),
    platformFee: Number(r.platform_fee),
    grandTotal: Number(r.grand_total),
    paymentStatus: r.payment_status as PaymentStatus,
    paymentId: r.payment_id ? String(r.payment_id) : undefined,
    orderIds: Array.isArray(r.order_ids) ? (r.order_ids as string[]) : [],
    createdAt: r.created_at ? new Date(String(r.created_at)).toISOString() : new Date().toISOString(),
  };
}

export async function listFoodParks(): Promise<FoodParkDTO[]> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = await pool.query("SELECT * FROM food_parks ORDER BY created_at ASC");
    if (rows.length > 0) {
      return rows.map((r) => ({ ...rowToPark(r), tvBoardEnabled: true }));
    }
  }
  await hydrateAdminFromStorage();
  const mem = getMemoryStore();
  return mem.parks.map((p) => ({
    ...p,
    platformFeePct: p.platformFeePct ?? mem.settings.platformFeePct,
    tvBoardEnabled: p.tvBoardEnabled !== false,
  }));
}

export async function getFoodPark(
  parkId = DEFAULT_PARK_ID,
  forceFresh = false
): Promise<FoodParkDTO> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = await pool.query("SELECT * FROM food_parks WHERE id = $1 LIMIT 1", [
      parkId,
    ]);
    if (rows[0]) return { ...rowToPark(rows[0]), tvBoardEnabled: true };
  }
  await hydrateAdminFromStorage(forceFresh);
  const mem = getMemoryStore();
  const park = mem.parks.find((p) => p.id === parkId) ?? mem.parks[0];
  return {
    ...park,
    platformFeePct: mem.settings.platformFeePct ?? park.platformFeePct,
    tvBoardEnabled: park.tvBoardEnabled !== false,
  };
}

export async function listShops(
  parkId = DEFAULT_PARK_ID,
  forceFresh = false
): Promise<ShopDTO[]> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } =
      parkId === "all"
        ? await pool.query("SELECT * FROM shops ORDER BY stall_number ASC")
        : await pool.query(
            "SELECT * FROM shops WHERE park_id = $1 ORDER BY stall_number ASC",
            [parkId]
          );
    return rows.map(rowToShop);
  }
  await hydrateCatalogFromStorage(forceFresh);
  return getMemoryStore()
    .shops.filter((s) => parkId === "all" || s.parkId === parkId)
    .sort((a, b) => a.stallNumber.localeCompare(b.stallNumber));
}

export async function getShopById(shopId: string): Promise<ShopDTO | null> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = await pool.query("SELECT * FROM shops WHERE id = $1 LIMIT 1", [
      shopId,
    ]);
    return rows[0] ? rowToShop(rows[0]) : null;
  }
  await hydrateCatalogFromStorage();
  return getMemoryStore().shops.find((s) => s.id === shopId) ?? null;
}

/**
 * Ensures a newly created vendor shop exists across serverless demo-memory lambdas
 * by hydrating from the signed manomay_auth JWT session when needed.
 */
export async function resolveShopForSession(session: {
  shopId?: string;
  shopName?: string;
  shopSlug?: string;
  stallNumber?: string;
  cuisine?: string;
  parkId?: string;
  name?: string;
}): Promise<ShopDTO | null> {
  if (!session.shopId) return null;
  const existing = await getShopById(session.shopId);
  if (existing) return existing;

  if (!session.shopName) return null;
  const hydrated: ShopDTO = {
    id: session.shopId,
    parkId: session.parkId || DEFAULT_PARK_ID,
    slug: session.shopSlug || session.shopId,
    stallNumber: session.stallNumber || "STALL-NEW",
    name: session.shopName,
    cuisine: session.cuisine || "Multi-Cuisine",
    tagline: "Freshly prepared food-park stall",
    bio: session.name
      ? `Independent kitchen operated by ${session.name}, serving freshly prepared ${session.cuisine || "house specialties"}.`
      : "",
    isVegOnly: false,
    isOpen: true,
    rushMinutesOffset: 0,
    rating: 4.8,
    commissionPct: 8,
    verificationStatus: "verified",
  };
  const mem = getMemoryStore();
  if (!mem.shops.some((s) => s.id === hydrated.id)) {
    mem.shops.push(hydrated);
    await persistCatalogToStorage();
  }
  return hydrated;
}

export async function getVendorProfileBySlug(slug: string): Promise<{
  shop: ShopDTO;
  products: ProductDTO[];
  reviews: ReviewDTO[];
} | null> {
  const normalized = slug.trim().toLowerCase();
  if (!normalized) return null;

  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = await pool.query(
      "SELECT * FROM shops WHERE LOWER(slug) = $1 OR id = $1 LIMIT 1",
      [normalized]
    );
    const shopRow = rows[0];
    if (!shopRow) return null;

    const shop = rowToShop(shopRow);
    const [products, reviewsRes] = await Promise.all([
      listProducts({ shopId: shop.id, includeUnavailable: false }),
      pool.query(
        "SELECT * FROM reviews WHERE shop_id = $1 AND is_hidden = FALSE ORDER BY created_at DESC LIMIT 12",
        [shop.id]
      ),
    ]);

    const reviews: ReviewDTO[] = reviewsRes.rows.map((r) => ({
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

    return { shop, products, reviews };
  }

  await hydrateCatalogFromStorage(true);
  const mem = getMemoryStore();
  const shop = mem.shops.find(
    (s) => s.slug?.toLowerCase() === normalized || s.id.toLowerCase() === normalized
  );
  if (!shop) return null;

  const products = mem.products.filter(
    (p) => p.shopId === shop.id && !p.isHidden
  );
  const reviews = mem.reviews.filter(
    (r) => r.shopId === shop.id && !r.isHidden
  );
  return { shop, products, reviews };
}

export async function createVendorInquiry(input: {
  shopId: string;
  senderName: string;
  senderEmail: string;
  message: string;
}): Promise<VendorInquiryDTO> {
  const inquiry: VendorInquiryDTO = {
    id: `inq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    shopId: input.shopId,
    senderName: input.senderName.trim(),
    senderEmail: input.senderEmail.trim().toLowerCase(),
    message: input.message.trim(),
    createdAt: new Date().toISOString(),
  };

  const pool = await ensureSupabasePool();
  if (pool) {
    await pool.query(
      `INSERT INTO vendor_inquiries (id, shop_id, sender_name, sender_email, message)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        inquiry.id,
        inquiry.shopId,
        inquiry.senderName,
        inquiry.senderEmail,
        inquiry.message,
      ]
    );
  } else {
    await hydrateCatalogFromStorage();
    getMemoryStore().inquiries.unshift(inquiry);
    await persistCatalogToStorage();
  }
  return inquiry;
}

export async function listProducts(filters?: {
  parkId?: string;
  shopId?: string;
  vegOnly?: boolean;
  includeUnavailable?: boolean;
  forceFresh?: boolean;
}): Promise<ProductDTO[]> {
  const parkId = filters?.parkId ?? (filters?.shopId ? "all" : DEFAULT_PARK_ID);
  const pool = await ensureSupabasePool();
  if (pool) {
    const clauses: string[] = [];
    const values: unknown[] = [];
    if (parkId !== "all") {
      values.push(parkId);
      clauses.push(`park_id = $${values.length}`);
    }
    if (filters?.shopId) {
      values.push(filters.shopId);
      clauses.push(`shop_id = $${values.length}`);
    }
    if (filters?.vegOnly) {
      clauses.push("is_veg = TRUE");
    }
    if (!filters?.includeUnavailable) {
      clauses.push("is_available = TRUE");
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const { rows } = await pool.query(
      `SELECT * FROM products ${where} ORDER BY created_at DESC`,
      values
    );
    return rows.map(rowToProduct);
  }

  await hydrateCatalogFromStorage(Boolean(filters?.forceFresh));
  return getMemoryStore().products.filter((p) => {
    if (parkId !== "all" && p.parkId !== parkId) return false;
    if (filters?.shopId && p.shopId !== filters.shopId) return false;
    if (filters?.vegOnly && !p.isVeg) return false;
    if (!filters?.includeUnavailable && !p.isAvailable) return false;
    return true;
  });
}

export async function getProductById(productId: string): Promise<ProductDTO | null> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = await pool.query("SELECT * FROM products WHERE id = $1 LIMIT 1", [
      productId,
    ]);
    return rows[0] ? rowToProduct(rows[0]) : null;
  }
  await hydrateCatalogFromStorage();
  return getMemoryStore().products.find((p) => p.id === productId) ?? null;
}

export async function toggleProductAvailability(
  productId: string,
  isAvailable: boolean
): Promise<ProductDTO | null> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = await pool.query(
      "UPDATE products SET is_available = $2 WHERE id = $1 RETURNING *",
      [productId, isAvailable]
    );
    return rows[0] ? rowToProduct(rows[0]) : null;
  }
  await hydrateCatalogFromStorage(true);
  const prod = getMemoryStore().products.find((p) => p.id === productId);
  if (!prod) return null;
  prod.isAvailable = isAvailable;
  await persistCatalogToStorage();
  return { ...prod };
}

export async function toggleProductVeg(
  productId: string,
  isVeg: boolean
): Promise<ProductDTO | null> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = await pool.query(
      "UPDATE products SET is_veg = $2, verified_by_vendor = TRUE WHERE id = $1 RETURNING *",
      [productId, isVeg]
    );
    return rows[0] ? rowToProduct(rows[0]) : null;
  }
  await hydrateCatalogFromStorage(true);
  const prod = getMemoryStore().products.find((p) => p.id === productId);
  if (!prod) return null;
  prod.isVeg = isVeg;
  prod.verifiedByVendor = true;
  await persistCatalogToStorage();
  return { ...prod };
}

export async function setShopRushOffset(
  shopId: string,
  rushMinutesOffset: number
): Promise<ShopDTO | null> {
  const clamped = Math.max(0, Math.min(30, Math.round(rushMinutesOffset)));
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = await pool.query(
      "UPDATE shops SET rush_minutes_offset = $2 WHERE id = $1 RETURNING *",
      [shopId, clamped]
    );
    return rows[0] ? rowToShop(rows[0]) : null;
  }
  await hydrateCatalogFromStorage(true);
  const shop = getMemoryStore().shops.find((s) => s.id === shopId);
  if (!shop) return null;
  shop.rushMinutesOffset = clamped;
  await persistCatalogToStorage();
  return { ...shop };
}

export async function updateShopProfile(
  shopId: string,
  patch: Partial<Pick<ShopDTO, "name" | "cuisine" | "tagline" | "bio" | "slug" | "isOpen" | "isVegOnly">>
): Promise<ShopDTO | null> {
  const cleanSlug = patch.slug
    ? patch.slug
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-|-$/g, "")
    : undefined;

  const pool = await ensureSupabasePool();
  if (pool) {
    const current = await getShopById(shopId);
    if (!current) return null;
    const next = {
      name: patch.name?.trim() || current.name,
      cuisine: patch.cuisine?.trim() || current.cuisine,
      tagline: patch.tagline?.trim() ?? current.tagline,
      bio: patch.bio?.trim() ?? current.bio ?? "",
      slug: cleanSlug || current.slug || current.id,
      isOpen: typeof patch.isOpen === "boolean" ? patch.isOpen : current.isOpen,
      isVegOnly: typeof patch.isVegOnly === "boolean" ? patch.isVegOnly : current.isVegOnly,
    };
    const { rows } = await pool.query(
      `UPDATE shops
       SET name = $2, cuisine = $3, tagline = $4, bio = $5, slug = $6, is_open = $7, is_veg_only = $8
       WHERE id = $1 RETURNING *`,
      [
        shopId,
        next.name,
        next.cuisine,
        next.tagline,
        next.bio,
        next.slug,
        next.isOpen,
        next.isVegOnly,
      ]
    );
    return rows[0] ? rowToShop(rows[0]) : null;
  }

  await hydrateCatalogFromStorage(true);
  const shop = getMemoryStore().shops.find((s) => s.id === shopId);
  if (!shop) return null;
  if (patch.name?.trim()) shop.name = patch.name.trim();
  if (patch.cuisine?.trim()) shop.cuisine = patch.cuisine.trim();
  if (typeof patch.tagline === "string") shop.tagline = patch.tagline.trim();
  if (typeof patch.bio === "string") shop.bio = patch.bio.trim();
  if (cleanSlug) shop.slug = cleanSlug;
  if (typeof patch.isOpen === "boolean") shop.isOpen = patch.isOpen;
  if (typeof patch.isVegOnly === "boolean") shop.isVegOnly = patch.isVegOnly;
  await persistCatalogToStorage();
  return { ...shop };
}

/**
 * Binds or migrates an existing vendor stall and all of its catalog dishes
 * to a specific Food Park so menu filtering and multi-park governance stay in sync.
 */
export async function assignShopToFoodPark(
  shopId: string,
  parkId: string
): Promise<{ shop: ShopDTO; park: FoodParkDTO } | null> {
  const parks = await listFoodParks();
  const targetPark = parks.find((p) => p.id === parkId);
  if (!targetPark) return null;

  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = await pool.query(
      "UPDATE shops SET park_id = $2 WHERE id = $1 RETURNING *",
      [shopId, targetPark.id]
    );
    if (!rows[0]) return null;
    await pool.query("UPDATE products SET park_id = $2 WHERE shop_id = $1", [
      shopId,
      targetPark.id,
    ]);
    return { shop: rowToShop(rows[0]), park: targetPark };
  }

  await hydrateCatalogFromStorage(true);
  const mem = getMemoryStore();
  const shop = mem.shops.find((s) => s.id === shopId);
  if (!shop) return null;
  shop.parkId = targetPark.id;
  for (const product of mem.products) {
    if (product.shopId === shopId) {
      product.parkId = targetPark.id;
    }
  }
  await persistCatalogToStorage();
  return { shop: { ...shop }, park: targetPark };
}

export async function publishVerifiedProducts(
  shopId: string,
  items: Array<{
    name: string;
    description?: string;
    category: string;
    price: number;
    isVeg: boolean;
    isAvailable: boolean;
    estimatedPrepMinutes: number;
    spiceLevel?: "mild" | "medium" | "spicy";
    isJainAvailable?: boolean;
    modifiers?: Array<{ name: string; options: string[] }>;
  }>
): Promise<ProductDTO[]> {
  const shop = await getShopById(shopId);
  const parkId = shop?.parkId ?? DEFAULT_PARK_ID;
  const created: ProductDTO[] = items.map((item, idx) => ({
    id: `prod-scan-${Date.now()}-${idx}`,
    parkId,
    shopId,
    name: item.name,
    description: item.description || "Verified directly from stall menu board.",
    category: item.category || "Menu Board",
    price: item.price,
    isVeg: item.isVeg,
    isAvailable: item.isAvailable,
    estimatedPrepMinutes: item.estimatedPrepMinutes || 10,
    spiceLevel: item.spiceLevel ?? "medium",
    isJainAvailable: Boolean(item.isJainAvailable),
    modifiers: item.modifiers ?? [],
    tags: [item.category.toLowerCase(), item.isVeg ? "veg" : "non-veg", "verified"],
    verifiedByVendor: true,
  }));

  const pool = await ensureSupabasePool();
  if (pool) {
    for (const p of created) {
      await pool.query(
        `INSERT INTO products (id, park_id, shop_id, name, description, category, price, is_veg, is_available, estimated_prep_minutes, spice_level, is_jain_available, modifiers, tags, verified_by_vendor)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14::jsonb,$15)`,
        [
          p.id,
          p.parkId,
          p.shopId,
          p.name,
          p.description,
          p.category,
          p.price,
          p.isVeg,
          p.isAvailable,
          p.estimatedPrepMinutes,
          p.spiceLevel ?? "medium",
          Boolean(p.isJainAvailable),
          JSON.stringify(p.modifiers ?? []),
          JSON.stringify(p.tags ?? []),
          true,
        ]
      );
    }
  } else {
    await hydrateCatalogFromStorage(true);
    getMemoryStore().products.unshift(...created);
    await persistCatalogToStorage();
  }
  return created;
}

export async function resolveOrCreateTableSession(params: {
  parkId?: string;
  table?: string;
  token?: string;
}): Promise<TableSessionDTO> {
  let parkId = params.parkId || DEFAULT_PARK_ID;
  let tableNumber = normalizeTableCode(params.table);
  let verified = false;

  if (params.token) {
    const check = verifyTableToken(params.token);
    if (check.valid && check.parkId && check.tableNumber) {
      parkId = check.parkId;
      tableNumber = check.tableNumber;
      verified = true;
    }
  }

  const sessionId = `sess-${parkId}-${tableNumber}`.toLowerCase();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 6).toISOString();
  const pool = await ensureSupabasePool();

  if (pool) {
    const { rows } = await pool.query(
      "SELECT * FROM table_sessions WHERE id = $1 AND expires_at > NOW() LIMIT 1",
      [sessionId]
    );
    if (rows[0]) {
      const existing = rows[0];
      const nextVerified = verified || Boolean(existing.verified);
      if (verified && !existing.verified) {
        await pool.query(
          "UPDATE table_sessions SET verified = TRUE, token = $2, expires_at = $3 WHERE id = $1",
          [sessionId, params.token ?? null, expiresAt]
        );
      }
      return {
        id: String(existing.id),
        parkId: String(existing.park_id),
        tableNumber: String(existing.table_number),
        verified: nextVerified,
        token: params.token ?? (existing.token ? String(existing.token) : undefined),
        sharedTab: Array.isArray(existing.shared_tab)
          ? (existing.shared_tab as SharedTabItem[])
          : [],
        expiresAt: new Date(String(existing.expires_at)).toISOString(),
        createdAt: existing.created_at
          ? new Date(String(existing.created_at)).toISOString()
          : new Date().toISOString(),
      };
    }

    await pool.query(
      `INSERT INTO table_sessions (id, park_id, table_number, verified, token, shared_tab, expires_at)
       VALUES ($1,$2,$3,$4,$5,'[]'::jsonb,$6)
       ON CONFLICT (id) DO UPDATE SET verified = EXCLUDED.verified, token = EXCLUDED.token, expires_at = EXCLUDED.expires_at, shared_tab = '[]'::jsonb`,
      [sessionId, parkId, tableNumber, verified, params.token ?? null, expiresAt]
    );
    return {
      id: sessionId,
      parkId,
      tableNumber,
      verified,
      token: params.token,
      sharedTab: [],
      expiresAt,
      createdAt: new Date().toISOString(),
    };
  }

  const mem = getMemoryStore();
  let existing = mem.tableSessions.find((s) => s.id === sessionId);
  if (!existing) {
    existing = {
      id: sessionId,
      parkId,
      tableNumber,
      verified,
      token: params.token,
      sharedTab: [],
      expiresAt,
      createdAt: new Date().toISOString(),
    };
    mem.tableSessions.push(existing);
  } else if (verified && !existing.verified) {
    existing.verified = true;
    existing.token = params.token;
    existing.expiresAt = expiresAt;
  }
  return { ...existing, sharedTab: [...existing.sharedTab] };
}

export async function addItemToSharedTab(params: {
  parkId: string;
  tableNumber: string;
  item: Omit<SharedTabItem, "id">;
}): Promise<TableSessionDTO> {
  const session = await resolveOrCreateTableSession({
    parkId: params.parkId,
    table: params.tableNumber,
  });
  const tabItem: SharedTabItem = {
    ...params.item,
    id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  };

  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = await pool.query(
      "UPDATE table_sessions SET shared_tab = shared_tab || $2::jsonb WHERE id = $1 RETURNING shared_tab",
      [session.id, JSON.stringify([tabItem])]
    );
    emitManomayEvent({
      type: "tab_updated",
      payload: { parkId: params.parkId, tableNumber: session.tableNumber },
    });
    return {
      ...session,
      sharedTab: Array.isArray(rows[0]?.shared_tab)
        ? (rows[0].shared_tab as SharedTabItem[])
        : [tabItem],
    };
  }

  const mem = getMemoryStore();
  const target = mem.tableSessions.find((s) => s.id === session.id);
  if (target) {
    target.sharedTab.push(tabItem);
  }
  emitManomayEvent({
    type: "tab_updated",
    payload: { parkId: params.parkId, tableNumber: session.tableNumber },
  });
  return {
    ...session,
    sharedTab: target ? [...target.sharedTab] : [tabItem],
  };
}

export async function clearSharedTab(parkId: string, tableNumber: string): Promise<void> {
  const normalized = normalizeTableCode(tableNumber);
  const sessionId = `sess-${parkId}-${normalized}`.toLowerCase();
  const pool = await ensureSupabasePool();
  if (pool) {
    await pool.query(
      "UPDATE table_sessions SET shared_tab = '[]'::jsonb WHERE id = $1",
      [sessionId]
    );
  } else {
    const target = getMemoryStore().tableSessions.find((s) => s.id === sessionId);
    if (target) target.sharedTab = [];
  }
}

export async function createSplitOrderGroup(input: {
  parkId: string;
  tableNumber: string;
  sessionId?: string;
  userId?: string;
  pickupMode: PickupMode;
  settlementMode: SettlementMode;
  items: OrderLineItem[];
  paymentId?: string;
  markPaid?: boolean;
}): Promise<OrderGroupDTO> {
  const normalizedTable = normalizeTableCode(input.tableNumber);
  const [park, shops, products] = await Promise.all([
    getFoodPark(input.parkId, true),
    listShops(input.parkId, true),
    listProducts({
      parkId: input.parkId,
      includeUnavailable: true,
      forceFresh: true,
    }),
  ]);
  const shopMap = new Map(shops.map((s) => [s.id, s]));
  const productMap = new Map(products.map((p) => [p.id, p]));

  const grouped = new Map<string, OrderLineItem[]>();
  for (const line of input.items) {
    const list = grouped.get(line.shopId) ?? [];
    list.push(line);
    grouped.set(line.shopId, list);
  }

  // Strictly block orders targeting closed/suspended stalls or 86'd items
  const closedStallNames: string[] = [];
  for (const [shopId, lines] of grouped.entries()) {
    const shop = shopMap.get(shopId);
    if (!shop) {
      throw new Error(
        `Order blocked: ${lines[0]?.shopName || shopId} is not available in this Food Park.`
      );
    }
    if (
      !shop.isOpen ||
      shop.verificationStatus === "suspended" ||
      shop.verificationStatus === "rejected"
    ) {
      closedStallNames.push(shop.name);
      continue;
    }
    for (const line of lines) {
      const catalogProduct = productMap.get(line.productId);
      if (catalogProduct && !catalogProduct.isAvailable) {
        throw new Error(
          `Order blocked: "${catalogProduct.name}" from ${shop.name} is currently sold out (86'd).`
        );
      }
    }
  }
  if (closedStallNames.length > 0) {
    throw new Error(
      `Order blocked: ${closedStallNames.join(", ")} ${
        closedStallNames.length === 1 ? "is" : "are"
      } currently CLOSED and not accepting orders.`
    );
  }

  const shopPrepTimes = new Map<string, number>();
  let maxParkPrep = 0;
  for (const [shopId, lines] of grouped.entries()) {
    const shop = shopMap.get(shopId);
    const rushOffset = shop?.rushMinutesOffset ?? 0;
    const stallMax =
      Math.max(...lines.map((l) => l.estimatedPrepMinutes || 8)) + rushOffset;
    shopPrepTimes.set(shopId, stallMax);
    if (stallMax > maxParkPrep) maxParkPrep = stallMax;
  }

  const pool = await ensureSupabasePool();
  if (!pool) {
    await hydrateOrdersFromStorage(true);
  }
  const mem = getMemoryStore();
  let seqNum = mem.receiptSeq++;
  if (pool) {
    const { rows } = await pool.query<{ cnt: string }>(
      "SELECT COUNT(*)::text AS cnt FROM order_groups"
    );
    seqNum = 409 + Number(rows[0]?.cnt ?? 0) + 1;
  }
  const receiptCode = `#MNM-${seqNum}`;
  const groupId = `grp-mnm-${seqNum}-${Date.now().toString(36)}`;
  const now = Date.now();
  const nowIso = new Date(now).toISOString();

  const paymentStatus: PaymentStatus = input.markPaid ? "paid" : "pending";
  const paymentId = input.paymentId || (input.markPaid ? `pay_upi_${seqNum}` : undefined);

  const orders: OrderDTO[] = [];
  let totalSubtotal = 0;
  let totalGst = 0;
  let totalPlatformFee = 0;

  let suffixIdx = 0;
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  for (const [shopId, lines] of grouped.entries()) {
    const shop = shopMap.get(shopId);
    const subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
    const gstAmount = Math.round(subtotal * 0.05);
    const platformFee = Math.max(1, Math.round(subtotal * (park.platformFeePct / 100)));
    const totalAmount = subtotal + gstAmount + platformFee;

    totalSubtotal += subtotal;
    totalGst += gstAmount;
    totalPlatformFee += platformFee;

    const stallPrep = shopPrepTimes.get(shopId) ?? 10;
    const fireDelayMinutes =
      input.pickupMode === "together" ? Math.max(0, maxParkPrep - stallPrep) : 0;
    const fireAt = new Date(now + fireDelayMinutes * 60_000).toISOString();
    const estimatedReadyMinutes =
      input.pickupMode === "together" ? maxParkPrep : stallPrep;

    const suffix = letters[suffixIdx % letters.length];
    suffixIdx++;
    const kotCode = `KOT-${seqNum}${suffix}`;

    orders.push({
      id: `ord-${seqNum}-${suffix.toLowerCase()}-${Date.now().toString(36)}`,
      kotCode,
      orderGroupId: groupId,
      receiptCode,
      parkId: input.parkId,
      shopId,
      shopName: shop?.name ?? lines[0].shopName,
      stallNumber: shop?.stallNumber ?? lines[0].stallNumber,
      tableNumber: normalizedTable,
      sessionId: input.sessionId,
      userId: input.userId,
      items: lines,
      subtotal,
      gstAmount,
      platformFee,
      totalAmount,
      status: "placed",
      paymentStatus,
      paymentId,
      pickupMode: input.pickupMode,
      estimatedReadyMinutes,
      fireDelayMinutes,
      fireAt,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  const dinerNames = Array.from(
    new Set(input.items.map((i) => i.dinerName?.trim()).filter(Boolean) as string[])
  );

  const group: OrderGroupDTO = {
    id: groupId,
    receiptCode,
    parkId: input.parkId,
    tableNumber: normalizedTable,
    sessionId: input.sessionId,
    userId: input.userId,
    dinerNames: dinerNames.length > 0 ? dinerNames : ["Table Host"],
    pickupMode: input.pickupMode,
    settlementMode: input.settlementMode,
    subtotal: totalSubtotal,
    gstAmount: totalGst,
    platformFee: totalPlatformFee,
    grandTotal: totalSubtotal + totalGst + totalPlatformFee,
    paymentStatus,
    paymentId,
    orderIds: orders.map((o) => o.id),
    orders,
    createdAt: nowIso,
  };

  if (pool) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        `INSERT INTO order_groups (id, receipt_code, park_id, table_number, session_id, user_id, diner_names, pickup_mode, settlement_mode, subtotal, gst_amount, platform_fee, grand_total, payment_status, payment_id, order_ids)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb)`,
        [
          group.id,
          group.receiptCode,
          group.parkId,
          group.tableNumber,
          group.sessionId ?? null,
          group.userId ?? null,
          JSON.stringify(group.dinerNames),
          group.pickupMode,
          group.settlementMode,
          group.subtotal,
          group.gstAmount,
          group.platformFee,
          group.grandTotal,
          group.paymentStatus,
          group.paymentId ?? null,
          JSON.stringify(group.orderIds),
        ]
      );

      for (const o of orders) {
        await client.query(
          `INSERT INTO orders (id, kot_code, order_group_id, receipt_code, park_id, shop_id, shop_name, stall_number, table_number, session_id, user_id, items, subtotal, gst_amount, platform_fee, total_amount, status, payment_status, payment_id, pickup_mode, estimated_ready_minutes, fire_delay_minutes, fire_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)`,
          [
            o.id,
            o.kotCode,
            o.orderGroupId,
            o.receiptCode,
            o.parkId,
            o.shopId,
            o.shopName,
            o.stallNumber,
            o.tableNumber,
            o.sessionId ?? null,
            o.userId ?? null,
            JSON.stringify(o.items),
            o.subtotal,
            o.gstAmount,
            o.platformFee,
            o.totalAmount,
            o.status,
            o.paymentStatus,
            o.paymentId ?? null,
            o.pickupMode,
            o.estimatedReadyMinutes,
            o.fireDelayMinutes,
            o.fireAt,
          ]
        );
      }
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } else {
    mem.orderGroups.unshift(group);
    mem.orders.unshift(...orders);
  }

  for (const ord of orders) {
    const notif: NotificationDTO = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      parkId: ord.parkId,
      tableNumber: ord.tableNumber,
      shopId: ord.shopId,
      userId: ord.userId,
      orderId: ord.id,
      kotCode: ord.kotCode,
      shopName: ord.shopName,
      stallNumber: ord.stallNumber,
      status: "placed",
      message: `${ord.kotCode} dispatched to ${ord.stallNumber} · ${ord.shopName}`,
      createdAt: nowIso,
    };
    if (pool) {
      await pool.query(
        `INSERT INTO notifications (id, park_id, table_number, order_id, kot_code, shop_name, stall_number, status, message)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          notif.id,
          notif.parkId,
          notif.tableNumber,
          notif.orderId,
          notif.kotCode,
          notif.shopName,
          notif.stallNumber,
          notif.status,
          notif.message,
        ]
      );
    } else {
      mem.notifications.unshift(notif);
    }
    emitManomayEvent({ type: "order_updated", payload: notif });
  }

  if (!pool) {
    await persistOrdersToStorage();
  }

  return group;
}

export async function getOrderGroupWithOrders(
  groupIdOrReceipt: string,
  forceFresh = false
): Promise<OrderGroupDTO | null> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows: groupRows } = await pool.query(
      "SELECT * FROM order_groups WHERE id = $1 OR receipt_code = $1 LIMIT 1",
      [groupIdOrReceipt]
    );
    if (!groupRows[0]) return null;
    const group = rowToOrderGroup(groupRows[0]);
    const { rows: orderRows } = await pool.query(
      "SELECT * FROM orders WHERE order_group_id = $1 ORDER BY kot_code ASC",
      [group.id]
    );
    group.orders = orderRows.map(rowToOrder);
    return group;
  }

  await hydrateOrdersFromStorage(forceFresh);
  const mem = getMemoryStore();
  const group = mem.orderGroups.find(
    (g) => g.id === groupIdOrReceipt || g.receiptCode === groupIdOrReceipt
  );
  if (!group) return null;
  const orders = mem.orders.filter((o) => o.orderGroupId === group.id);
  return { ...group, orders };
}

export async function getOrderById(orderId: string): Promise<OrderDTO | null> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = await pool.query("SELECT * FROM orders WHERE id = $1 LIMIT 1", [
      orderId,
    ]);
    return rows[0] ? rowToOrder(rows[0]) : null;
  }
  await hydrateOrdersFromStorage();
  return getMemoryStore().orders.find((o) => o.id === orderId) ?? null;
}

export async function listOrders(filters?: {
  parkId?: string;
  shopId?: string;
  tableNumber?: string;
  userId?: string;
  forceFresh?: boolean;
}): Promise<OrderDTO[]> {
  const parkId =
    filters?.parkId ?? (filters?.shopId && filters?.shopId !== "all" ? "all" : DEFAULT_PARK_ID);
  const pool = await ensureSupabasePool();
  if (pool) {
    const clauses: string[] = [];
    const values: unknown[] = [];
    if (parkId !== "all") {
      values.push(parkId);
      clauses.push(`park_id = $${values.length}`);
    }
    if (filters?.shopId && filters.shopId !== "all") {
      values.push(filters.shopId);
      clauses.push(`shop_id = $${values.length}`);
    }
    if (filters?.tableNumber) {
      values.push(normalizeTableCode(filters.tableNumber));
      clauses.push(`table_number = $${values.length}`);
    }
    if (filters?.userId) {
      values.push(filters.userId);
      clauses.push(`user_id = $${values.length}`);
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const { rows } = await pool.query(
      `SELECT * FROM orders ${where} ORDER BY created_at DESC LIMIT 100`,
      values
    );
    return rows.map(rowToOrder);
  }

  await hydrateOrdersFromStorage(Boolean(filters?.forceFresh));
  return getMemoryStore().orders.filter((o) => {
    if (parkId !== "all" && o.parkId !== parkId) return false;
    if (filters?.shopId && filters.shopId !== "all" && o.shopId !== filters.shopId) return false;
    if (
      filters?.tableNumber &&
      o.tableNumber !== normalizeTableCode(filters.tableNumber)
    ) {
      return false;
    }
    if (filters?.userId && o.userId !== filters.userId) return false;
    return true;
  });
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus
): Promise<OrderDTO | null> {
  const nowIso = new Date().toISOString();
  const pool = await ensureSupabasePool();
  let updated: OrderDTO | null = null;

  if (pool) {
    const { rows } = await pool.query(
      "UPDATE orders SET status = $2, updated_at = NOW() WHERE id = $1 RETURNING *",
      [orderId, status]
    );
    if (rows[0]) updated = rowToOrder(rows[0]);
  } else {
    await hydrateOrdersFromStorage(true);
    const ord = getMemoryStore().orders.find((o) => o.id === orderId);
    if (ord) {
      ord.status = status;
      ord.updatedAt = nowIso;
      updated = { ...ord };
    }
  }

  if (updated) {
    const labelMap: Record<OrderStatus, string> = {
      placed: "received by counter",
      preparing: "now firing on the line",
      ready: "READY for pickup at counter",
      delivered: "picked up & completed",
      cancelled: "cancelled & refunded",
    };
    const notif: NotificationDTO = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      parkId: updated.parkId,
      tableNumber: updated.tableNumber,
      shopId: updated.shopId,
      userId: updated.userId,
      orderId: updated.id,
      kotCode: updated.kotCode,
      shopName: updated.shopName,
      stallNumber: updated.stallNumber,
      status: updated.status,
      message: `${updated.kotCode} (${updated.stallNumber} · ${updated.shopName}) is ${labelMap[status]}.`,
      createdAt: nowIso,
    };
    if (pool) {
      await pool.query(
        `INSERT INTO notifications (id, park_id, table_number, order_id, kot_code, shop_name, stall_number, status, message)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          notif.id,
          notif.parkId,
          notif.tableNumber,
          notif.orderId,
          notif.kotCode,
          notif.shopName,
          notif.stallNumber,
          notif.status,
          notif.message,
        ]
      );
    } else {
      getMemoryStore().notifications.unshift(notif);
    }
    emitManomayEvent({ type: "order_updated", payload: notif });
  }

  if (!pool && updated) {
    await persistOrdersToStorage();
  }

  return updated;
}

export async function markOrderGroupPaymentStatus(params: {
  orderGroupId?: string;
  receiptCode?: string;
  paymentStatus: PaymentStatus;
  paymentId: string;
}): Promise<OrderGroupDTO | null> {
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = params.orderGroupId
      ? await pool.query(
          "UPDATE order_groups SET payment_status = $2, payment_id = $3 WHERE id = $1 RETURNING *",
          [params.orderGroupId, params.paymentStatus, params.paymentId]
        )
      : await pool.query(
          "UPDATE order_groups SET payment_status = $2, payment_id = $3 WHERE receipt_code = $1 RETURNING *",
          [params.receiptCode, params.paymentStatus, params.paymentId]
        );
    if (!rows[0]) return null;
    const group = rowToOrderGroup(rows[0]);
    await pool.query(
      "UPDATE orders SET payment_status = $2, payment_id = $3 WHERE order_group_id = $1",
      [group.id, params.paymentStatus, params.paymentId]
    );
    return group;
  }

  await hydrateOrdersFromStorage(true);
  const mem = getMemoryStore();
  const group = mem.orderGroups.find(
    (g) => g.id === params.orderGroupId || g.receiptCode === params.receiptCode
  );
  if (!group) return null;
  group.paymentStatus = params.paymentStatus;
  group.paymentId = params.paymentId;
  for (const ord of mem.orders) {
    if (ord.orderGroupId === group.id) {
      ord.paymentStatus = params.paymentStatus;
      ord.paymentId = params.paymentId;
    }
  }
  await persistOrdersToStorage();
  return { ...group };
}

export async function listRecentNotifications(
  tableNumber?: string,
  parkId = DEFAULT_PARK_ID,
  forceFresh = false,
  userId?: string
): Promise<NotificationDTO[]> {
  const normalized = tableNumber ? normalizeTableCode(tableNumber) : undefined;
  const pool = await ensureSupabasePool();
  if (pool) {
    const { rows } = normalized
      ? await pool.query(
          "SELECT * FROM notifications WHERE park_id = $1 AND table_number = $2 ORDER BY created_at DESC LIMIT 15",
          [parkId, normalized]
        )
      : await pool.query(
          "SELECT * FROM notifications WHERE park_id = $1 ORDER BY created_at DESC LIMIT 15",
          [parkId]
        );
    return rows.map((d) => ({
      id: String(d.id),
      parkId: String(d.park_id),
      tableNumber: String(d.table_number),
      orderId: String(d.order_id),
      kotCode: String(d.kot_code),
      shopName: String(d.shop_name),
      stallNumber: String(d.stall_number),
      status: d.status as OrderStatus,
      message: String(d.message),
      createdAt: d.created_at
        ? new Date(String(d.created_at)).toISOString()
        : new Date().toISOString(),
    }));
  }
  await hydrateOrdersFromStorage(forceFresh);
  return getMemoryStore()
    .notifications.filter((n) => {
      if (n.parkId !== parkId) return false;
      if (normalized && n.tableNumber !== normalized) return false;
      if (userId && n.userId !== userId) return false;
      return true;
    })
    .slice(0, 15);
}
