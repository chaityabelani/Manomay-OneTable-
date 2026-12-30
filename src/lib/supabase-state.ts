import { resolveSupabaseAuthConfig } from "@/lib/supabase-auth";
import type {
  AuditLogDTO,
  CouponDTO,
  FoodParkDTO,
  NotificationDTO,
  OrderDTO,
  OrderGroupDTO,
  ParkAdminDTO,
  PayoutRequestDTO,
  PlatformSettingsDTO,
  ProductDTO,
  ReviewDTO,
  ShopDTO,
  UserProfileDTO,
  VendorInquiryDTO,
} from "@/types/manomay";

export const STATE_BUCKET = "manomay-state";
export const DISH_IMAGES_BUCKET = "dish-images";

const CACHE_TTL_MS = 2_000;

export interface PersistedCatalog {
  shops: ShopDTO[];
  products: ProductDTO[];
  coupons: CouponDTO[];
  reviews: ReviewDTO[];
  inquiries: VendorInquiryDTO[];
  users?: UserProfileDTO[];
  wishlists?: Record<string, string[]>;
}

export interface PersistedOrdersState {
  orders: OrderDTO[];
  orderGroups: OrderGroupDTO[];
  notifications: NotificationDTO[];
  payouts: PayoutRequestDTO[];
  receiptSeq: number;
}

export interface PersistedAdminState {
  auditLogs: AuditLogDTO[];
  settings: PlatformSettingsDTO;
  bannedUserIds: string[];
  tables?: string[];
  tablesByPark?: Record<string, string[]>;
  parks?: FoodParkDTO[];
  parkAdmins?: ParkAdminDTO[];
}

declare global {
  // eslint-disable-next-line no-var
  var _manomayBucketsReady: Set<string> | undefined;
  // eslint-disable-next-line no-var
  var _manomayCatalogSyncAt: number | undefined;
  // eslint-disable-next-line no-var
  var _manomayOrdersSyncAt: number | undefined;
  // eslint-disable-next-line no-var
  var _manomayAdminSyncAt: number | undefined;
  // eslint-disable-next-line no-var
  var _manomayCatalogInflight: Promise<PersistedCatalog | null> | undefined;
  // eslint-disable-next-line no-var
  var _manomayOrdersInflight: Promise<PersistedOrdersState | null> | undefined;
  // eslint-disable-next-line no-var
  var _manomayAdminInflight: Promise<PersistedAdminState | null> | undefined;
  // eslint-disable-next-line no-var
  var _manomayCatalogData: PersistedCatalog | null | undefined;
  // eslint-disable-next-line no-var
  var _manomayOrdersData: PersistedOrdersState | null | undefined;
  // eslint-disable-next-line no-var
  var _manomayAdminData: PersistedAdminState | null | undefined;
}

export async function ensureStorageBucket(
  bucketId: string,
  isPublic: boolean
): Promise<boolean> {
  const cfg = resolveSupabaseAuthConfig();
  if (!cfg) return false;

  if (!global._manomayBucketsReady) {
    global._manomayBucketsReady = new Set();
  }
  if (global._manomayBucketsReady.has(bucketId)) return true;

  try {
    const checkRes = await fetch(
      `${cfg.url}/storage/v1/bucket/${encodeURIComponent(bucketId)}`,
      {
        headers: {
          apikey: cfg.serviceKey,
          Authorization: `Bearer ${cfg.serviceKey}`,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
      }
    );
    if (checkRes.ok) {
      global._manomayBucketsReady.add(bucketId);
      return true;
    }

    const createRes = await fetch(`${cfg.url}/storage/v1/bucket`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
      },
      body: JSON.stringify({
        id: bucketId,
        name: bucketId,
        public: isPublic,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(3500),
    });
    if (createRes.ok || createRes.status === 409) {
      global._manomayBucketsReady.add(bucketId);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function readStateJson<T>(objectName: string): Promise<T | null> {
  const cfg = resolveSupabaseAuthConfig();
  if (!cfg) return null;

  try {
    const res = await fetch(
      `${cfg.url}/storage/v1/object/${STATE_BUCKET}/${objectName}?t=${Date.now()}`,
      {
        headers: {
          apikey: cfg.serviceKey,
          Authorization: `Bearer ${cfg.serviceKey}`,
          "Cache-Control": "no-cache",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(3500),
      }
    );
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function writeStateJson(objectName: string, data: unknown): Promise<void> {
  const cfg = resolveSupabaseAuthConfig();
  if (!cfg) return;

  const ready = await ensureStorageBucket(STATE_BUCKET, false);
  if (!ready) return;

  try {
    const res = await fetch(
      `${cfg.url}/storage/v1/object/${STATE_BUCKET}/${objectName}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: cfg.serviceKey,
          Authorization: `Bearer ${cfg.serviceKey}`,
          "x-upsert": "true",
          "cache-control": "0",
        },
        body: JSON.stringify(data),
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error(
        `[supabase-state] Failed writing ${objectName}: HTTP ${res.status} ${detail}`
      );
    }
  } catch (err) {
    console.error(`[supabase-state] Failed writing ${objectName}:`, err);
  }
}

export async function loadCatalogFromSupabase(
  forceFresh = false
): Promise<PersistedCatalog | null> {
  const now = Date.now();
  if (
    !forceFresh &&
    global._manomayCatalogSyncAt &&
    now - global._manomayCatalogSyncAt < CACHE_TTL_MS
  ) {
    return global._manomayCatalogData ?? null;
  }
  if (!forceFresh && global._manomayCatalogInflight) {
    return global._manomayCatalogInflight;
  }
  const req = readStateJson<PersistedCatalog>("catalog.json").then((data) => {
    if (data) global._manomayCatalogData = data;
    return data;
  }).finally(() => {
    global._manomayCatalogInflight = undefined;
    global._manomayCatalogSyncAt = Date.now();
  });
  global._manomayCatalogInflight = req;
  return req;
}

export async function saveCatalogToSupabase(
  catalog: PersistedCatalog
): Promise<void> {
  global._manomayCatalogData = catalog;
  global._manomayCatalogSyncAt = Date.now();
  global._manomayCatalogInflight = undefined;
  await writeStateJson("catalog.json", catalog);
}

export async function loadOrdersFromSupabase(
  forceFresh = false
): Promise<PersistedOrdersState | null> {
  const now = Date.now();
  if (
    !forceFresh &&
    global._manomayOrdersSyncAt &&
    now - global._manomayOrdersSyncAt < CACHE_TTL_MS
  ) {
    return global._manomayOrdersData ?? null;
  }
  if (!forceFresh && global._manomayOrdersInflight) {
    return global._manomayOrdersInflight;
  }
  const req = readStateJson<PersistedOrdersState>("orders.json").then((data) => {
    if (data) global._manomayOrdersData = data;
    return data;
  }).finally(() => {
    global._manomayOrdersInflight = undefined;
    global._manomayOrdersSyncAt = Date.now();
  });
  global._manomayOrdersInflight = req;
  return req;
}

export async function saveOrdersToSupabase(
  ordersState: PersistedOrdersState
): Promise<void> {
  global._manomayOrdersData = ordersState;
  global._manomayOrdersSyncAt = Date.now();
  global._manomayOrdersInflight = undefined;
  await writeStateJson("orders.json", ordersState);
}

export async function loadAdminStateFromSupabase(
  forceFresh = false
): Promise<PersistedAdminState | null> {
  const now = Date.now();
  if (
    !forceFresh &&
    global._manomayAdminSyncAt &&
    now - global._manomayAdminSyncAt < CACHE_TTL_MS
  ) {
    return global._manomayAdminData ?? null;
  }
  if (!forceFresh && global._manomayAdminInflight) {
    return global._manomayAdminInflight;
  }
  const req = readStateJson<PersistedAdminState>("admin.json").then((data) => {
    if (data) global._manomayAdminData = data;
    return data;
  }).finally(() => {
    global._manomayAdminInflight = undefined;
    global._manomayAdminSyncAt = Date.now();
  });
  global._manomayAdminInflight = req;
  return req;
}

export async function saveAdminStateToSupabase(
  adminState: PersistedAdminState
): Promise<void> {
  global._manomayAdminData = adminState;
  global._manomayAdminSyncAt = Date.now();
  global._manomayAdminInflight = undefined;
  await writeStateJson("admin.json", adminState);
}
