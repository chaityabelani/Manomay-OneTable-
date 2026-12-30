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
  parkId?: string | null;
}

/**
 * Real-time ticket synchronization hook:
 * - Reads lastOrderGroup from store.getState() so EventSource never churns on store mutations
 * - Combines SSE (/api/events/stream), BroadcastChannel cross-tab sync, and 3s visible polling
 */
export function useLiveTickets({
  groupId,
  tableNumber,
  parkId,
}: UseLiveTicketsOptions) {
  const storeTable = useCartStore((s) => s.tableNumber);
  const storeParkId = useCartStore((s) => s.parkId);
  const ownerUserId = useCartStore((s) => s.ownerUserId);

  const [group, setGroup] = useState<OrderGroupDTO | null>(null);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [connectionMode, setConnectionMode] = useState<"live" | "sync">("live");

  const initialLoadedRef = useRef(false);
  const effectiveParkId = parkId || storeParkId || "park-indiranagar-01";

  const refresh = useCallback(async () => {
    if (!initialLoadedRef.current) {
      setLoading(true);
    }

    try {
      const { lastOrderGroup } = useCartStore.getState();
      const targetGroupId = groupId || (!tableNumber ? lastOrderGroup?.id : null);

      if (targetGroupId && !tableNumber) {
        const res = await fetch(
          `/api/orders?groupId=${encodeURIComponent(
            targetGroupId
          )}&scope=customer&_=${Date.now()}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const data = await res.json();
          if (data.group) {
            setGroup(data.group);
            setOrders(
              mergeWithLiveLedger(data.group.orders ?? [], {
                parkId: data.group.parkId,
                userId: ownerUserId || data.group.userId,
              })
            );
            initialLoadedRef.current = true;
            setLoading(false);
            return;
          }
        }
      }

      const tbl = tableNumber || storeTable || "TBL-08";
      const res = await fetch(
        `/api/orders?table=${encodeURIComponent(tbl)}&parkId=${encodeURIComponent(
          effectiveParkId
        )}&scope=customer&_=${Date.now()}`,
        { cache: "no-store" }
      );
      let serverOrders: OrderDTO[] = [];
      if (res.ok) {
        const data = await res.json();
        serverOrders = data.orders ?? [];
      }

      const merged = mergeWithLiveLedger(serverOrders, {
        parkId: effectiveParkId,
        tableNumber: tbl,
        userId: ownerUserId || "unauthenticated",
      });
      const matchingLocalGroup =
        lastOrderGroup &&
        (!ownerUserId || lastOrderGroup.userId === ownerUserId) &&
        (lastOrderGroup.id === targetGroupId ||
          (lastOrderGroup.tableNumber === tbl &&
            lastOrderGroup.parkId === effectiveParkId))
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
  }, [groupId, tableNumber, storeTable, effectiveParkId, ownerUserId]);

  const activeTable = group?.tableNumber || tableNumber || storeTable || "TBL-08";
  const activeStreamParkId = group?.parkId || effectiveParkId;

  useEffect(() => {
    let active = true;
    void refresh();

    const es = new EventSource(
      `/api/events/stream?table=${encodeURIComponent(
        activeTable
      )}&parkId=${encodeURIComponent(activeStreamParkId)}`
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
          setOrders((prev) =>
            prev.map((ord) =>
              ord.id === orderId && createdAt >= ord.updatedAt
                ? { ...ord, status, updatedAt: createdAt }
                : ord
            )
          );
          void refresh();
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
            {
              parkId: activeStreamParkId,
              tableNumber: activeTable,
              userId: ownerUserId || "unauthenticated",
            }
          )
        );
      } else if (msg.type === "orders_placed") {
        setOrders((prev) =>
          mergeWithLiveLedger(prev, {
            parkId: activeStreamParkId,
            tableNumber: activeTable,
            userId: ownerUserId || "unauthenticated",
          })
        );
      }
    });

    // Fast 3s poll while tab is visible so serverless multi-lambda state updates cleanly
    const syncTimer = setInterval(() => {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    }, 3000);

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void refresh();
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
  }, [refresh, activeTable, activeStreamParkId, ownerUserId]);

  return {
    group,
    orders,
    loading,
    connectionMode,
    refresh,
  };
}
