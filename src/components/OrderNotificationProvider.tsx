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
import { subscribeLiveSync } from "@/lib/live-sync";
import { useCartStore } from "@/store/useCartStore";
import type { NotificationDTO, OrderDTO, UserRole } from "@/types/manomay";

const TOAST_AUTO_HIDE_MS = 5000;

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
  const [toasts, setToasts] = useState<NotificationDTO[]>([]);
  const [history, setHistory] = useState<NotificationDTO[]>([]);
  const seenKeys = useRef<Set<string>>(new Set());
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const isAuthPage = pathname === "/" || pathname === "/login";
  const isVendorView = pathname.startsWith("/vendor") || role === "vendor";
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
    (notif: NotificationDTO) => {
      const dedupeKey = `${notif.orderId}:${notif.status}`;
      if (seenKeys.current.has(notif.id) || seenKeys.current.has(dedupeKey)) {
        return;
      }
      seenKeys.current.add(notif.id);
      seenKeys.current.add(dedupeKey);

      setHistory((prev) => [notif, ...prev].slice(0, 20));
      setToasts((prev) => [notif, ...prev].slice(0, 3));

      const timer = setTimeout(() => {
        dismissToast(notif.id);
      }, TOAST_AUTO_HIDE_MS);
      timersRef.current.set(notif.id, timer);
    },
    [dismissToast]
  );

  // Clear all pending auto-dismiss timers on unmount
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  // Resolve current authenticated role whenever navigating between views
  useEffect(() => {
    if (isAuthPage) {
      setRole(null);
      setToasts([]);
      return;
    }

    let cancelled = false;
    fetch("/api/auth/role", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled) {
          setRole(data?.session?.role ?? null);
        }
      })
      .catch(() => {
        if (!cancelled) setRole(null);
      });

    return () => {
      cancelled = true;
    };
  }, [pathname, isAuthPage]);

  // Role-scoped live notifications:
  // - Vendor side: "placed" (Order Received)
  // - Consumer side: "ready" (Order Ready / Pick Up)
  useEffect(() => {
    if (isAuthPage) return;
    if (!isVendorView && (!isConsumerView || !tableNumber)) return;

    const streamUrl = isVendorView
      ? "/api/events/stream"
      : `/api/events/stream?table=${encodeURIComponent(tableNumber)}`;
    const es = new EventSource(streamUrl);

    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data);
        if (parsed.type !== "order_updated" || !parsed.payload) return;
        const notif = parsed.payload as NotificationDTO;

        if (isVendorView && notif.status === "placed") {
          enqueueToast(notif);
        } else if (isConsumerView && notif.status === "ready") {
          enqueueToast(normalizeReadyNotification(notif));
        }
      } catch {
        // Ignore keepalive parse errors
      }
    };

    const unsubSync = subscribeLiveSync((msg) => {
      if (isVendorView && msg.type === "orders_placed") {
        msg.orders.forEach((order) => {
          enqueueToast(buildPlacedNotification(order));
        });
      } else if (
        isConsumerView &&
        msg.type === "status_updated" &&
        msg.notification.status === "ready"
      ) {
        enqueueToast(normalizeReadyNotification(msg.notification));
      }
    });

    // Lightweight vendor fallback poll for newly placed orders across serverless instances
    let vendorInitialized = false;
    const knownPlacedOrderIds = new Set<string>();
    let pollInterval: ReturnType<typeof setInterval> | null = null;

    if (isVendorView) {
      const checkPlacedOrders = async () => {
        try {
          const res = await fetch("/api/orders", { cache: "no-store" });
          if (!res.ok) return;
          const data = (await res.json()) as { orders?: OrderDTO[] };
          const placed = (data.orders ?? []).filter((o) => o.status === "placed");

          if (!vendorInitialized) {
            placed.forEach((o) => knownPlacedOrderIds.add(o.id));
            vendorInitialized = true;
            return;
          }

          placed.forEach((order) => {
            if (!knownPlacedOrderIds.has(order.id)) {
              knownPlacedOrderIds.add(order.id);
              enqueueToast(buildPlacedNotification(order));
            }
          });
        } catch {
          // Ignore transient network poll failures
        }
      };

      void checkPlacedOrders();
      pollInterval = setInterval(checkPlacedOrders, 5000);
    }

    return () => {
      es.close();
      unsubSync();
      if (pollInterval) clearInterval(pollInterval);
    };
  }, [isAuthPage, isVendorView, isConsumerView, tableNumber, enqueueToast]);

  return (
    <NotificationContext.Provider
      value={{
        notifications: history,
        pushLocalNotification: enqueueToast,
      }}
    >
      {children}
      {toasts.length > 0 && (
        <div className="fixed bottom-24 right-4 z-50 flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-auto">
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
