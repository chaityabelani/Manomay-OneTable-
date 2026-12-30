"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  OrderGroupDTO,
  OrderStatus,
  PickupMode,
  ProductDTO,
  SettlementMode,
  ShopDTO,
} from "@/types/manomay";

export interface CartItem {
  lineKey: string;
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

export interface ShopCartGroup {
  shopId: string;
  shopName: string;
  stallNumber: string;
  items: CartItem[];
  subtotal: number;
  maxPrepMinutes: number;
}

interface CartState {
  ownerUserId?: string;
  parkId: string;
  tableNumber: string;
  sessionId?: string;
  sessionVerified: boolean;
  activeDinerName: string;
  pickupMode: PickupMode;
  settlementMode: SettlementMode;
  items: CartItem[];
  lastReceiptCode?: string;
  lastGroupId?: string;
  lastOrderGroup?: OrderGroupDTO;
  bindUserSession: (userId: string | null) => void;
  setTableContext: (ctx: {
    parkId?: string;
    tableNumber: string;
    sessionId?: string;
    verified?: boolean;
  }) => void;
  setActiveDinerName: (name: string) => void;
  setPickupMode: (mode: PickupMode) => void;
  setSettlementMode: (mode: SettlementMode) => void;
  addItem: (
    product: ProductDTO,
    shop: Pick<ShopDTO, "id" | "name" | "stallNumber">,
    opts?: { modifierSummary?: string; dinerName?: string }
  ) => void;
  updateQuantity: (lineKey: string, delta: number) => void;
  removeItem: (lineKey: string) => void;
  clearCart: () => void;
  setLastOrder: (groupId: string, receiptCode: string, group?: OrderGroupDTO) => void;
  updateLocalOrderStatus: (orderId: string, status: OrderStatus) => void;
  getItemsByShop: () => ShopCartGroup[];
  getTotalItems: () => number;
  getSubtotal: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      ownerUserId: undefined,
      parkId: "park-indiranagar-01",
      tableNumber: "TBL-08",
      sessionId: undefined,
      sessionVerified: false,
      activeDinerName: "Host",
      pickupMode: "together",
      settlementMode: "single_host",
      items: [],
      lastReceiptCode: undefined,
      lastGroupId: undefined,
      lastOrderGroup: undefined,

      bindUserSession: (userId) =>
        set((state) => {
          if (!userId) {
            return {
              ownerUserId: undefined,
              items: [],
              lastReceiptCode: undefined,
              lastGroupId: undefined,
              lastOrderGroup: undefined,
            };
          }
          if (state.ownerUserId !== userId) {
            return {
              ownerUserId: userId,
              items: [],
              lastReceiptCode: undefined,
              lastGroupId: undefined,
              lastOrderGroup: undefined,
            };
          }
          return state;
        }),

      setTableContext: (ctx) =>
        set((state) => ({
          parkId: ctx.parkId ?? state.parkId,
          tableNumber: ctx.tableNumber,
          sessionId: ctx.sessionId ?? state.sessionId,
          sessionVerified: ctx.verified ?? state.sessionVerified,
        })),

      setActiveDinerName: (name) =>
        set({ activeDinerName: name.trim() || "Host" }),

      setPickupMode: (mode) => set({ pickupMode: mode }),

      setSettlementMode: (mode) => set({ settlementMode: mode }),

      addItem: (product, shop, opts) => {
        const dinerName = (opts?.dinerName || get().activeDinerName || "Host").trim();
        const modifierSummary = opts?.modifierSummary?.trim() || "";
        const lineKey = `${product.id}::${modifierSummary}::${dinerName}`;

        set((state) => {
          const existing = state.items.find((i) => i.lineKey === lineKey);
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.lineKey === lineKey ? { ...i, quantity: i.quantity + 1 } : i
              ),
            };
          }
          const newItem: CartItem = {
            lineKey,
            productId: product.id,
            shopId: shop.id,
            shopName: shop.name,
            stallNumber: shop.stallNumber,
            name: product.name,
            price: product.price,
            quantity: 1,
            isVeg: product.isVeg,
            estimatedPrepMinutes: product.estimatedPrepMinutes,
            dinerName,
            modifierSummary: modifierSummary || undefined,
          };
          return { items: [...state.items, newItem] };
        });
      },

      updateQuantity: (lineKey, delta) =>
        set((state) => ({
          items: state.items
            .map((i) =>
              i.lineKey === lineKey ? { ...i, quantity: i.quantity + delta } : i
            )
            .filter((i) => i.quantity > 0),
        })),

      removeItem: (lineKey) =>
        set((state) => ({
          items: state.items.filter((i) => i.lineKey !== lineKey),
        })),

      clearCart: () => set({ items: [] }),

      setLastOrder: (groupId, receiptCode, group) =>
        set({
          lastGroupId: groupId,
          lastReceiptCode: receiptCode,
          lastOrderGroup: group,
        }),

      updateLocalOrderStatus: (orderId, status) =>
        set((state) => {
          if (!state.lastOrderGroup?.orders) return state;
          const nowIso = new Date().toISOString();
          return {
            lastOrderGroup: {
              ...state.lastOrderGroup,
              orders: state.lastOrderGroup.orders.map((ord) =>
                ord.id === orderId
                  ? { ...ord, status, updatedAt: nowIso }
                  : ord
              ),
            },
          };
        }),

      getItemsByShop: () => {
        const map = new Map<string, ShopCartGroup>();
        for (const item of get().items) {
          const existing = map.get(item.shopId);
          if (existing) {
            existing.items.push(item);
            existing.subtotal += item.price * item.quantity;
            existing.maxPrepMinutes = Math.max(
              existing.maxPrepMinutes,
              item.estimatedPrepMinutes
            );
          } else {
            map.set(item.shopId, {
              shopId: item.shopId,
              shopName: item.shopName,
              stallNumber: item.stallNumber,
              items: [item],
              subtotal: item.price * item.quantity,
              maxPrepMinutes: item.estimatedPrepMinutes,
            });
          }
        }
        return Array.from(map.values()).sort((a, b) =>
          a.stallNumber.localeCompare(b.stallNumber)
        );
      },

      getTotalItems: () =>
        get().items.reduce((sum, item) => sum + item.quantity, 0),

      getSubtotal: () =>
        get().items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    }),
    {
      name: "manomay-cart-v1",
    }
  )
);
