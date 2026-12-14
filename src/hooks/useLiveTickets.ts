"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  mergeWithLiveLedger,
  subscribeLiveSync,
} from "@/lib/live-sync";
import { useCartStore } from "@/store/useCartStore";
import type { OrderDTO, OrderGroupDTO, OrderStatus } from "@/types/manomay";

export const STATUS_DISPLAY: Record<OrderStatus, string> = {
  placed: "Order Received",
  preparing: "Cooking",
  ready: "Ready for Pickup",
  delivered: "Picked Up",
  cancelled: "Cancelled",
};

interface UseLiveTicketsOptions {
  groupId?: string | null;
  tableNumber?: string | null;
}

/**
 * Real-time ticket synchronization hook:
 * - Reads lastOrderGroup from store.getState() so EventSource never churns on store mutations
 * - Combines SSE (/api/events/stream), BroadcastChannel cross-tab sync, and 5s background polling
 */
export function useLiveTickets({ groupId, tableNumber }: UseLiveTicketsOptions) {
  const storeTable = useCartStore((s) => s.tableNumber);

  const [group, setGroup] = useState<OrderGroupDTO | null>(null);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [connectionMode, setConnectionMode] = useState<"live" | "sync">("live");

  const initialLoadedRef = useRef(false);

  const refresh = useCallback(async () => {
    if (!initialLoadedRef.current) {
      setLoading(true);
    }

    try {
      const { lastOrderGroup } = useCartStore.getState();
      const targetGroupId = groupId || (!tableNumber ? lastOrderGroup?.id : null);

      if (targetGroupId && !tableNumber) {
        const res = await fetch(
          `/api/orders?groupId=${encodeURIComponent(targetGroupId)}`
        );
        if (res.ok) {
          const data = await res.json();
          if (data.group) {
            setGroup(data.group);
            setOrders(mergeWithLiveLedger(data.group.orders ?? []));
            initialLoadedRef.current = true;
            setLoading(false);
            return;
          }
        }
      }

      const tbl = tableNumber || storeTable || "TBL-08";
      const res = await fetch(`/api/orders?table=${encodeURIComponent(tbl)}`);
      let serverOrders: OrderDTO[] = [];
      if (res.ok) {
        const data = await res.json();
        serverOrders = data.orders ?? [];
      }

      const merged = mergeWithLiveLedger(serverOrders, { tableNumber: tbl });
      const matchingLocalGroup =
        lastOrderGroup &&
        (lastOrderGroup.id === targetGroupId ||
          lastOrderGroup.tableNumber === tbl)
          ? lastOrderGroup
          : null;

      if (matchingLocalGroup) {
        setGroup(matchingLocalGroup);
      }

      setOrders(merged);
      initialLoadedRef.current = true;
    } finally {
      setLoading(false);
    }
  }, [groupId, tableNumber, storeTable]);

  useEffect(() => {
    let active = true;
    refresh();

    const effectiveTable = tableNumber || storeTable || "TBL-08";
    const es = new EventSource(
      `/api/events/stream?table=${encodeURIComponent(effectiveTable)}`
    );

    es.onopen = () => {
      if (active) setConnectionMode("live");
    };

    es.onmessage = (event) => {
      if (!active) return;
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === "order_updated" && msg.payload) {
          const { orderId, status, createdAt } = msg.payload as {
            orderId: string;
            status: OrderStatus;
            createdAt: string;
          };
          setOrders((prev) => {
            const exists = prev.some((o) => o.id === orderId);
            if (!exists) {
              refresh();
              return prev;
            }
            return prev.map((ord) =>
              ord.id === orderId && createdAt >= ord.updatedAt
                ? { ...ord, status, updatedAt: createdAt }
                : ord
            );
          });
        }
      } catch {
        // Ignore heartbeat
      }
    };

    es.onerror = () => {
      if (active) setConnectionMode("sync");
    };

    const unsubSync = subscribeLiveSync((msg) => {
      if (!active) return;
      if (msg.type === "status_updated") {
        setOrders((prev) =>
          mergeWithLiveLedger(
            prev.map((o) => (o.id === msg.order.id ? msg.order : o)),
            { tableNumber: effectiveTable }
          )
        );
      } else if (msg.type === "orders_placed") {
        setOrders((prev) =>
          mergeWithLiveLedger(prev, { tableNumber: effectiveTable })
        );
      }
    });

    // Only poll while tab is visible to avoid background network waste
    const syncTimer = setInterval(() => {
      if (document.visibilityState === "visible") {
        refresh();
      }
    }, 5000);

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      active = false;
      es.close();
      unsubSync();
      clearInterval(syncTimer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh, tableNumber, storeTable]);

  return {
    group,
    orders,
    loading,
    connectionMode,
    refresh,
  };
}
