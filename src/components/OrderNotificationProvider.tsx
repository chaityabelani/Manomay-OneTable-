"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { OrderToast } from "@/components/OrderToast";
import { mergeWithLiveLedger, subscribeLiveSync } from "@/lib/live-sync";
import { useCartStore } from "@/store/useCartStore";
import type { NotificationDTO, OrderDTO, UserRole } from "@/types/manomay";

const TOAST_AUTO_HIDE_MS = 5000;
const NOTIFIED_STORAGE_KEY = "manomay-notified-keys-v1";
const roleSessionCache = new Map<
  string,
  { role: UserRole | null; shopId: string | null; userId: string | null; ts: number }
>();

interface NotificationContextValue {
  notifications: NotificationDTO[];
  pushLocalNotification: (n: NotificationDTO) => void;
}

const NotificationContext = createContext<NotificationContextValue>({
  notifications: [],
  pushLocalNotification: () => {},
});

export function useOrderNotifications() {
  return useContext(NotificationContext);
}

function readPersistedNotifiedKeys(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(NOTIFIED_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function persistNotifiedKey(key: string): void {
  if (typeof window === "undefined") return;
  try {
    const current = Array.from(readPersistedNotifiedKeys());
    if (current.includes(key)) return;
    const next = [...current, key].slice(-120);
    window.localStorage.setItem(NOTIFIED_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

function buildPlacedNotification(order: OrderDTO): NotificationDTO {
  const itemSummary =
    order.items.length > 0
      ? order.items.map((item) => `${item.name} ×${item.quantity}`).join(", ")
      : `${order.kotCode} items`;

  return {
    id: `placed-${order.id}`,
    parkId: order.parkId,
    tableNumber: order.tableNumber,
    orderId: order.id,
    kotCode: order.kotCode,
    shopName: order.shopName,
    stallNumber: order.stallNumber,
    status: "placed",
    message: `Order received from ${order.tableNumber} for ${order.shopName}: ${itemSummary}.`,
    createdAt: order.createdAt || new Date().toISOString(),
  };
}

function buildReadyNotificationFromOrder(order: OrderDTO): NotificationDTO {
  return {
    id: `ready-${order.id}`,
    parkId: order.parkId,
    tableNumber: order.tableNumber,
    orderId: order.id,
    kotCode: order.kotCode,
    shopName: order.shopName,
    stallNumber: order.stallNumber,
    status: "ready",
    message: `${order.kotCode} from ${order.shopName} is ready! Please pick up at ${order.stallNumber}.`,
    createdAt: order.updatedAt || new Date().toISOString(),
  };
}

function normalizeReadyNotification(notif: NotificationDTO): NotificationDTO {
  return {
    ...notif,
    message: `${notif.kotCode} from ${notif.shopName} is ready! Please pick up at ${notif.stallNumber}.`,
  };
}

export function OrderNotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const tableNumber = useCartStore((s) => s.tableNumber);
  const [role, setRole] = useState<UserRole | null>(null);
  const [shopId, setShopId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<NotificationDTO[]>([]);
  const [history, setHistory] = useState<NotificationDTO[]>([]);
  const seenKeys = useRef<Set<string>>(new Set());
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const isAuthPage =
    pathname === "/" ||
    pathname === "/login" ||
    pathname.startsWith("/login/") ||
    pathname.startsWith("/signup/") ||
    pathname.startsWith("/admin");

  const portalMatch = pathname.match(/^\/portal\/([^/]+)/);
  const activeVendorShopId =
    (portalMatch ? decodeURIComponent(portalMatch[1]) : null) || shopId;
  const isVendorView =
    pathname.startsWith("/portal/") ||
    pathname.startsWith("/vendor") ||
    role === "vendor";
  const isConsumerView = !isAuthPage && !isVendorView && role !== "super-admin";

  const dismissToast = useCallback((id: string) => {
    const existingTimer = timersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const enqueueToast = useCallback(
    (notif: NotificationDTO, audienceOverride?: "vendor" | "consumer") => {
      const audience = audienceOverride ?? (isVendorView ? "vendor" : "consumer");
      const dedupeKey = `${audience}:${notif.orderId}:${notif.status}`;
      const persisted = readPersistedNotifiedKeys();

      if (seenKeys.current.has(dedupeKey) || persisted.has(dedupeKey)) {
        return;
      }

      seenKeys.current.add(dedupeKey);
      persistNotifiedKey(dedupeKey);

      setHistory((prev) => [notif, ...prev].slice(0, 20));
      setToasts((prev) => [notif, ...prev].slice(0, 3));

      const existingTimer = timersRef.current.get(notif.id);
      if (existingTimer) clearTimeout(existingTimer);

      const timer = setTimeout(() => {
        dismissToast(notif.id);
      }, TOAST_AUTO_HIDE_MS);
      timersRef.current.set(notif.id, timer);
    },
    [dismissToast, isVendorView]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  useEffect(() => {
    if (isAuthPage) {
      setRole(null);
      setShopId(null);
      setUserId(null);
      setToasts([]);
      setHistory([]);
      return;
    }

    let cancelled = false;
    const scope =
      pathname.startsWith("/portal/") || pathname.startsWith("/vendor")
        ? "vendor"
        : pathname.startsWith("/admin")
          ? "admin"
          : "customer";

    const cached = roleSessionCache.get(scope);
    if (cached && Date.now() - cached.ts < 5_000) {
      setRole(cached.role);
      setShopId(cached.shopId);
      setUserId(cached.userId);
      return;
    }

    fetch(`/api/auth/role?scope=${scope}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled) {
          const nextRole: UserRole | null = data?.session?.role ?? null;
          const nextShopId: string | null = data?.session?.shopId ?? null;
          const nextUserId: string | null = data?.session?.userId ?? null;
          roleSessionCache.set(scope, {
            role: nextRole,
            shopId: nextShopId,
            userId: nextUserId,
            ts: Date.now(),
          });
          setRole(nextRole);
          setShopId(nextShopId);
          setUserId(nextUserId);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRole(null);
          setShopId(null);
          setUserId(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [pathname, isAuthPage]);

  const shouldPollOrders =
    isVendorView ||
    pathname.startsWith("/confirmation") ||
    pathname.startsWith("/dashboard");

  useEffect(() => {
    if (isAuthPage || !shouldPollOrders) return;
    if (!isVendorView && (!isConsumerView || !tableNumber || !userId)) return;
    if (isVendorView && !activeVendorShopId) return;

    const notifyFromOrders = (serverOrders: OrderDTO[]) => {
      if (isVendorView && activeVendorShopId) {
        const merged = mergeWithLiveLedger(serverOrders, {
          shopId: activeVendorShopId,
        });
        const placedOrders = merged.filter((o) => o.status === "placed");
        placedOrders.slice(0, 3).forEach((order) => {
          enqueueToast(buildPlacedNotification(order), "vendor");
        });
      } else if (isConsumerView && tableNumber && userId) {
        const merged = mergeWithLiveLedger(serverOrders, {
          tableNumber,
          userId,
        });
        const readyOrders = merged.filter((o) => o.status === "ready");
        readyOrders.slice(0, 3).forEach((order) => {
          enqueueToast(buildReadyNotificationFromOrder(order), "consumer");
        });
      }
    };

    notifyFromOrders([]);

    const streamUrl = isVendorView
      ? `/api/events/stream?shopId=${encodeURIComponent(activeVendorShopId!)}`
      : `/api/events/stream?table=${encodeURIComponent(tableNumber)}`;
    const es = new EventSource(streamUrl);

    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data);
        if (parsed.type !== "order_updated" || !parsed.payload) return;
        const notif = parsed.payload as NotificationDTO;

        if (isVendorView && notif.status === "placed") {
          enqueueToast(notif, "vendor");
        } else if (
          isConsumerView &&
          notif.status === "ready" &&
          (!notif.userId || notif.userId === userId)
        ) {
          enqueueToast(normalizeReadyNotification(notif), "consumer");
        }
      } catch {
        // Ignore keepalive parse errors
      }
    };

    const unsubSync = subscribeLiveSync((msg) => {
      if (isVendorView && msg.type === "orders_placed" && activeVendorShopId) {
        msg.orders
          .filter(
            (order) =>
              order.status === "placed" && order.shopId === activeVendorShopId
          )
          .forEach((order) => {
            enqueueToast(buildPlacedNotification(order), "vendor");
          });
      } else if (
        isConsumerView &&
        msg.type === "status_updated" &&
        msg.notification.status === "ready" &&
        msg.order.userId === userId
      ) {
        enqueueToast(normalizeReadyNotification(msg.notification), "consumer");
      }
    });

    const pollUrl = isVendorView
      ? "/api/orders"
      : `/api/orders?table=${encodeURIComponent(tableNumber)}&scope=customer`;

    const checkOrders = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch(pollUrl, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { orders?: OrderDTO[] };
        notifyFromOrders(data.orders ?? []);
      } catch {
        // Ignore transient poll errors
      }
    };

    void checkOrders();
    const pollInterval = setInterval(checkOrders, 12_000);

    return () => {
      es.close();
      unsubSync();
      clearInterval(pollInterval);
    };
  }, [
    isAuthPage,
    shouldPollOrders,
    isVendorView,
    isConsumerView,
    activeVendorShopId,
    tableNumber,
    userId,
    enqueueToast,
  ]);

  return (
    <NotificationContext.Provider
      value={{
        notifications: history,
        pushLocalNotification: enqueueToast,
      }}
    >
      {children}
      {toasts.length > 0 && (
        <div className="fixed top-20 right-4 z-50 flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-auto">
          {toasts.map((toast) => (
            <OrderToast
              key={toast.id}
              notification={toast}
              onDismiss={dismissToast}
            />
          ))}
        </div>
      )}
    </NotificationContext.Provider>
  );
}
