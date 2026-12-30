export type OrderStatus = "placed" | "preparing" | "ready" | "delivered" | "cancelled";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type PickupMode = "together" | "as_ready";
export type SettlementMode = "single_host" | "split_diner";
export type UserRole = "customer" | "vendor" | "super-admin";
export type VerificationStatus = "pending_review" | "verified" | "rejected" | "suspended";

export interface FoodParkDTO {
  id: string;
  slug: string;
  name: string;
  city: string;
  address: string;
  gstNumber: string;
  platformFeePct: number;
  activeTables: number;
  tvBoardEnabled?: boolean;
}

export interface ShopDTO {
  id: string;
  parkId: string;
  slug?: string;
  stallNumber: string;
  name: string;
  cuisine: string;
  tagline: string;
  bio?: string;
  logoUrl?: string;
  bannerUrl?: string;
  isVegOnly: boolean;
  isOpen: boolean;
  rushMinutesOffset: number;
  rating: number;
  commissionPct: number;
  verificationStatus?: VerificationStatus;
}

export interface VendorInquiryDTO {
  id: string;
  shopId: string;
  senderName: string;
  senderEmail: string;
  message: string;
  createdAt: string;
}

export interface ProductModifier {
  name: string;
  options: string[];
}

export interface ProductDTO {
  id: string;
  parkId: string;
  shopId: string;
  name: string;
  description: string;
  category: string;
  price: number;
  stockCount?: number;
  isVeg: boolean;
  isAvailable: boolean; // false = 86'd
  estimatedPrepMinutes: number;
  spiceLevel?: "mild" | "medium" | "spicy";
  isJainAvailable?: boolean;
  modifiers?: ProductModifier[];
  tags?: string[];
  imageUrl?: string;
  verifiedByVendor: boolean;
  isFlagged?: boolean;
  isHidden?: boolean;
}

export interface OrderLineItem {
  productId: string;
  shopId: string;
  shopName: string;
  stallNumber: string;
  name: string;
  price: number;
  quantity: number;
  isVeg: boolean;
  estimatedPrepMinutes: number;
  dinerName?: string;
  modifierSummary?: string;
  notes?: string;
}

export interface OrderDTO {
  id: string;
  kotCode: string;
  orderGroupId: string;
  receiptCode: string;
  parkId: string;
  shopId: string;
  shopName: string;
  stallNumber: string;
  tableNumber: string;
  sessionId?: string;
  userId?: string;
  items: OrderLineItem[];
  subtotal: number;
  gstAmount: number;
  platformFee: number;
  totalAmount: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentId?: string;
  pickupMode: PickupMode;
  estimatedReadyMinutes: number;
  fireDelayMinutes: number;
  fireAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderGroupDTO {
  id: string;
  receiptCode: string;
  parkId: string;
  tableNumber: string;
  sessionId?: string;
  userId?: string;
  dinerNames: string[];
  pickupMode: PickupMode;
  settlementMode: SettlementMode;
  subtotal: number;
  gstAmount: number;
  platformFee: number;
  discountAmount?: number;
  couponCode?: string;
  grandTotal: number;
  paymentStatus: PaymentStatus;
  paymentId?: string;
  orderIds: string[];
  orders?: OrderDTO[];
  createdAt: string;
}

export interface SharedTabItem {
  id: string;
  productId: string;
  shopId: string;
  shopName: string;
  stallNumber: string;
  name: string;
  price: number;
  quantity: number;
  isVeg: boolean;
  estimatedPrepMinutes: number;
  dinerName: string;
  modifierSummary?: string;
}

export interface TableSessionDTO {
  id: string;
  parkId: string;
  tableNumber: string;
  verified: boolean;
  token?: string;
  sharedTab: SharedTabItem[];
  expiresAt: string;
  createdAt: string;
}

export interface NotificationDTO {
  id: string;
  parkId: string;
  tableNumber: string;
  shopId?: string;
  userId?: string;
  orderId: string;
  kotCode: string;
  shopName: string;
  stallNumber: string;
  status: OrderStatus;
  message: string;
  createdAt: string;
}

export interface UserProfileDTO {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  savedAddress: string;
  dietaryPreference: "all" | "veg" | "jain";
  loyaltyPoints: number;
  isBanned: boolean;
  shopId?: string;
  createdAt: string;
}

export interface ReviewDTO {
  id: string;
  parkId: string;
  shopId: string;
  productId: string;
  productName: string;
  userId: string;
  userName: string;
  orderId?: string;
  rating: number;
  comment: string;
  isFlagged: boolean;
  isHidden: boolean;
  createdAt: string;
}

export interface CouponDTO {
  id: string;
  shopId: string;
  code: string;
  type: "percentage" | "fixed";
  value: number;
  minOrder: number;
  usageLimit: number;
  usedCount: number;
  active: boolean;
  expiresAt: string;
}

export interface PayoutRequestDTO {
  id: string;
  shopId: string;
  shopName: string;
  amount: number;
  destination: string;
  status: "pending" | "paid";
  createdAt: string;
}

export interface PlatformSettingsDTO {
  platformFeePct: number;
  loyaltyPointsPer100Inr: number;
  maintenanceMode: boolean;
  lastBackupAt?: string;
}

export interface AuditLogDTO {
  id: string;
  actorRole: UserRole;
  actorName: string;
  action: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface ParkAdminDTO {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  mfaCode: string;
  parkId: string;
  parkName: string;
  active: boolean;
  createdAt: string;
  createdBy: string;
}

export type PublicParkAdminDTO = Omit<ParkAdminDTO, "passwordHash">;
