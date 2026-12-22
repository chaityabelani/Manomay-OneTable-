import { resolveSupabaseAuthConfig } from "@/lib/supabase-auth";
import type {
  CouponDTO,
  NotificationDTO,
  OrderDTO,
  OrderGroupDTO,
  PayoutRequestDTO,
  ProductDTO,
  ReviewDTO,
  ShopDTO,
  VendorInquiryDTO,
} from "@/types/manomay";

export const STATE_BUCKET = "manomay-state";
export const DISH_IMAGES_BUCKET = "dish-images";

const CACHE_TTL_MS = 1500;

export interface PersistedCatalog {
  shops: ShopDTO[];
  products: ProductDTO[];
  coupons: CouponDTO[];
  reviews: ReviewDTO[];
  inquiries: VendorInquiryDTO[];
}

export interface PersistedOrdersState {
  orders: OrderDTO[];
  orderGroups: OrderGroupDTO[];
  notifications: NotificationDTO[];
  payouts: PayoutRequestDTO[];
  receiptSeq: number;
}

declare global {
  // eslint-disable-next-line no-var
  var _manomayBucketsReady: Set<string> | undefined;
  // eslint-disable-next-line no-var
  var _manomayCatalogSyncAt: number | undefined;
  // eslint-disable-next-line no-var
  var _manomayOrdersSyncAt: number | undefined;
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
      `${cfg.url}/storage/v1/object/${STATE_BUCKET}/${objectName}`,
      {
        headers: {
          apikey: cfg.serviceKey,
          Authorization: `Bearer ${cfg.serviceKey}`,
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
    await fetch(`${cfg.url}/storage/v1/object/${STATE_BUCKET}/${objectName}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
        "x-upsert": "true",
      },
      body: JSON.stringify(data),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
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
    return null;
  }
  const data = await readStateJson<PersistedCatalog>("catalog.json");
  global._manomayCatalogSyncAt = Date.now();
  return data;
}

export async function saveCatalogToSupabase(
  catalog: PersistedCatalog
): Promise<void> {
  global._manomayCatalogSyncAt = Date.now();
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
    return null;
  }
  const data = await readStateJson<PersistedOrdersState>("orders.json");
  global._manomayOrdersSyncAt = Date.now();
  return data;
}

export async function saveOrdersToSupabase(
  ordersState: PersistedOrdersState
): Promise<void> {
  global._manomayOrdersSyncAt = Date.now();
  await writeStateJson("orders.json", ordersState);
}
