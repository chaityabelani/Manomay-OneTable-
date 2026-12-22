import type {
  AuditLogDTO,
  CouponDTO,
  FoodParkDTO,
  NotificationDTO,
  OrderDTO,
  OrderGroupDTO,
  PayoutRequestDTO,
  ProductDTO,
  ReviewDTO,
  ShopDTO,
  UserProfileDTO,
} from "@/types/manomay";

export const DEFAULT_PARK_ID = "park-indiranagar-01";

export const SEED_PARK: FoodParkDTO = {
  id: DEFAULT_PARK_ID,
  slug: "indiranagar-chowk",
  name: "Manomay Chowk · Indiranagar",
  city: "Bengaluru",
  address: "100 Feet Road, HAL 2nd Stage, Indiranagar",
  gstNumber: "29AABCM4091K1Z8",
  platformFeePct: 2.5,
  activeTables: 24,
};

// All demo stalls & demo products removed — stalls and dishes come strictly from live Vendors
export const SEED_SHOPS: ShopDTO[] = [];

export const SEED_PRODUCTS: ProductDTO[] = [];

export const SEED_ORDER_GROUPS: OrderGroupDTO[] = [];

export const SEED_ORDERS: OrderDTO[] = [];

export const SEED_NOTIFICATIONS: NotificationDTO[] = [];

export const SEED_USERS: UserProfileDTO[] = [];

export const SEED_WISHLIST_PRODUCT_IDS: string[] = [];

export const SEED_REVIEWS: ReviewDTO[] = [];

export const SEED_COUPONS: CouponDTO[] = [];

export const SEED_PAYOUTS: PayoutRequestDTO[] = [];

export const SEED_AUDIT_LOGS: AuditLogDTO[] = [];
