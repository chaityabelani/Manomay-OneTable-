export type OrderStatus = "placed" | "preparing" | "ready" | "delivered";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type PickupMode = "together" | "as_ready";
export type SettlementMode = "single_host" | "split_diner";
export type UserRole = "customer" | "vendor" | "super-admin";

export interface FoodParkDTO {
  id: string;
  slug: string;
  name: string;
  city: string;
  address: string;
  gstNumber: string;
  platformFeePct: number;
  activeTables: number;
}

export interface ShopDTO {
  id: string;
  parkId: string;
  stallNumber: string;
  name: string;
  cuisine: string;
  tagline: string;
  isVegOnly: boolean;
  isOpen: boolean;
  rushMinutesOffset: number;
  rating: number;
  commissionPct: number;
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
  isVeg: boolean;
  isAvailable: boolean; // false = 86'd
  estimatedPrepMinutes: number;
  spiceLevel?: "mild" | "medium" | "spicy";
  isJainAvailable?: boolean;
  modifiers?: ProductModifier[];
  tags?: string[];
  verifiedByVendor: boolean;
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
  dinerNames: string[];
  pickupMode: PickupMode;
  settlementMode: SettlementMode;
  subtotal: number;
  gstAmount: number;
  platformFee: number;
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
  orderId: string;
  kotCode: string;
  shopName: string;
  stallNumber: string;
  status: OrderStatus;
  message: string;
  createdAt: string;
}
