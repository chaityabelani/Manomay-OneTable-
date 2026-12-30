"use client";

import type { NotificationDTO, OrderDTO, OrderStatus } from "@/types/manomay";

const LEDGER_KEY = "manomay-live-ledger-v1";
const CHANNEL_NAME = "manomay-live-sync";

interface LiveLedger {
  ownerUserId?: string;
  ordersById: Record<string, OrderDTO>;
  statusById: Record<string, { status: OrderStatus; updatedAt: string }>;
}

export type LiveSyncMessage =
  | { type: "orders_placed"; orders: OrderDTO[] }
  | { type: "status_updated"; notification: NotificationDTO; order: OrderDTO };

function readLedger(): LiveLedger {
  if (typeof window === "undefined") {
    return { ordersById: {}, statusById: {} };
  }
  try {
    const raw = window.localStorage.getItem(LEDGER_KEY);
    if (!raw) return { ordersById: {}, statusById: {} };
    const parsed = JSON.parse(raw) as Partial<LiveLedger>;
    return {
      ownerUserId: parsed.ownerUserId,
      ordersById: parsed.ordersById ?? {},
      statusById: parsed.statusById ?? {},
    };
  } catch {
    return { ordersById: {}, statusById: {} };
  }
}

export function syncLiveLedgerUser(userId: string | null): void {
  if (typeof window === "undefined") return;
  const ledger = readLedger();
  if (!userId) {
    writeLedger({ ownerUserId: undefined, ordersById: {}, statusById: {} });
    return;
  }
  if (ledger.ownerUserId !== userId) {
    writeLedger({ ownerUserId: userId, ordersById: {}, statusById: {} });
  }
}

function writeLedger(ledger: LiveLedger): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LEDGER_KEY, JSON.stringify(ledger));
  } catch {
    // Ignore storage quota issues
  }
}

function broadcast(msg: LiveSyncMessage): void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return;
  }
  try {
    const ch = new BroadcastChannel(CHANNEL_NAME);
    ch.postMessage(msg);
    ch.close();
  } catch {
    // Ignore BroadcastChannel unavailability
  }
}

export function recordPlacedOrders(orders: OrderDTO[]): void {
  if (orders.length === 0) return;
  const ledger = readLedger();
  const orderOwner = orders[0]?.userId;
  if (orderOwner && ledger.ownerUserId !== orderOwner) {
    ledger.ownerUserId = orderOwner;
    ledger.ordersById = {};
    ledger.statusById = {};
  }
  for (const ord of orders) {
    ledger.ordersById[ord.id] = ord;
    ledger.statusById[ord.id] = { status: ord.status, updatedAt: ord.updatedAt };
  }
  writeLedger(ledger);
  broadcast({ type: "orders_placed", orders });
}

export function recordOrderStatusChange(
  order: OrderDTO,
  nextStatus: OrderStatus
): NotificationDTO {
  const nowIso = new Date().toISOString();
  const updatedOrder: OrderDTO = {
    ...order,
    status: nextStatus,
    updatedAt: nowIso,
  };

  const ledger = readLedger();
  ledger.ordersById[order.id] = updatedOrder;
  ledger.statusById[order.id] = { status: nextStatus, updatedAt: nowIso };
  writeLedger(ledger);

  const labelMap: Record<OrderStatus, string> = {
    placed: "Order Received by counter",
    preparing: "Cooking on the line",
    ready: "READY for pickup at counter",
    delivered: "Picked Up & completed",
    cancelled: "Cancelled & refunded",
  };

  const notification: NotificationDTO = {
    id: `notif-sync-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    parkId: order.parkId,
    tableNumber: order.tableNumber,
    shopId: order.shopId,
    userId: order.userId,
    orderId: order.id,
    kotCode: order.kotCode,
    shopName: order.shopName,
    stallNumber: order.stallNumber,
    status: nextStatus,
    message: `${order.kotCode} (${order.stallNumber} · ${order.shopName}) is ${labelMap[nextStatus]}.`,
    createdAt: nowIso,
  };

  broadcast({
    type: "status_updated",
    notification,
    order: updatedOrder,
  });

  return notification;
}

export function mergeWithLiveLedger(
  serverOrders: OrderDTO[],
  filters?: { parkId?: string; shopId?: string; tableNumber?: string; userId?: string }
): OrderDTO[] {
  const ledger = readLedger();
  const mergedMap = new Map<string, OrderDTO>();

  for (const ord of serverOrders) {
    const localStatus = ledger.statusById[ord.id];
    if (localStatus && localStatus.updatedAt >= ord.updatedAt) {
      mergedMap.set(ord.id, {
        ...ord,
        status: localStatus.status,
        updatedAt: localStatus.updatedAt,
      });
    } else {
      mergedMap.set(ord.id, ord);
    }
  }

  // Only merge local cached orders when they strictly belong to the active user (or shop KDS)
  const localAllowedForUser =
    !filters?.userId ||
    (ledger.ownerUserId && ledger.ownerUserId === filters.userId);

  if (localAllowedForUser) {
    for (const localOrd of Object.values(ledger.ordersById)) {
      if (filters?.userId && localOrd.userId !== filters.userId) {
        continue;
      }
      if (filters?.parkId && localOrd.parkId !== filters.parkId) {
        continue;
      }
      if (
        filters?.shopId &&
        filters.shopId !== "all" &&
        localOrd.shopId !== filters.shopId
      ) {
        continue;
      }
      if (
        filters?.tableNumber &&
        localOrd.tableNumber !== filters.tableNumber
      ) {
        continue;
      }
      if (!mergedMap.has(localOrd.id)) {
        const st = ledger.statusById[localOrd.id];
        mergedMap.set(
          localOrd.id,
          st && st.updatedAt >= localOrd.updatedAt
            ? { ...localOrd, status: st.status, updatedAt: st.updatedAt }
            : localOrd
        );
      }
    }
  }

  return Array.from(mergedMap.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function subscribeLiveSync(
  onMessage: (msg: LiveSyncMessage) => void
): () => void {
  if (typeof window === "undefined") return () => {};

  let ch: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== "undefined") {
    try {
      ch = new BroadcastChannel(CHANNEL_NAME);
      ch.onmessage = (ev) => {
        if (ev.data) onMessage(ev.data as LiveSyncMessage);
      };
    } catch {
      ch = null;
    }
  }

  const onStorage = (ev: StorageEvent) => {
    if (ev.key === LEDGER_KEY) {
      const ledger = readLedger();
      onMessage({
        type: "orders_placed",
        orders: Object.values(ledger.ordersById),
      });
    }
  };
  window.addEventListener("storage", onStorage);

  return () => {
    ch?.close();
    window.removeEventListener("storage", onStorage);
  };
}
