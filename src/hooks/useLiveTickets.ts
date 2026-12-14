"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  mergeWithLiveLedger,
  recordOrderStatusChange,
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

const NEXT_STAGE: Partial<Record<OrderStatus, OrderStatus>> = {
  placed: "preparing",
  preparing: "ready",
  ready: "delivered",
};

interface UseLiveTicketsOptions {
  groupId?: string | null;
  tableNumber?: string | null;
}

export function useLiveTickets({ groupId, tableNumber }: UseLiveTicketsOptions) {
  const lastOrderGroup = useCartStore((s) => s.lastOrderGroup);
  const storeTable = useCartStore((s) => s.tableNumber);
  const updateLocalOrderStatus = useCartStore((s) => s.updateLocalOrderStatus);

  const [group, setGroup] = useState<OrderGroupDTO | null>(null);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [connectionMode, setConnectionMode] = useState<"live" | "sync">("live");
  const [usingLocalFallback, setUsingLocalFallback] = useState(false);

  const initialLoadedRef = useRef(false);

  const refresh = useCallback(async () => {
    if (!initialLoadedRef.current) {
      setLoading(true);
    }

    try {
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
            setUsingLocalFallback(false);
            initialLoadedRef.current = true;
            setLoading(false);
            return;
          }
        }
      }

      const tbl = tableNumber || storeTable || "TBL-08";
      const res = await fetch(`/api/orders?table=${encodeURIComponent(tbl)}`);
      let serverOrders: OrderDTO[] = [];
      let mode: string | undefined;
      if (res.ok) {
        const data = await res.json();
        serverOrders = data.orders ?? [];
        mode = data.mode;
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
      setUsingLocalFallback(mode === "demo-memory");
      initialLoadedRef.current = true;
    } finally {
      setLoading(false);
    }
  }, [groupId, tableNumber, lastOrderGroup, storeTable]);

  useEffect(() => {
    let active = true;
    refresh();

    const effectiveTable = tableNumber || storeTable || "TBL-08";
    const streamUrl = `/api/events/stream?table=${encodeURIComponent(effectiveTable)}`;
    const es = new EventSource(streamUrl);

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

    // Instant cross-tab BroadcastChannel + localStorage sync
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

    const syncTimer = setInterval(refresh, 4000);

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

  const advanceDemoStage = (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    const next = NEXT_STAGE[target.status];
    if (!next) return;

    const nowIso = new Date().toISOString();
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId ? { ...o, status: next, updatedAt: nowIso } : o
      )
    );
    updateLocalOrderStatus(orderId, next);
    recordOrderStatusChange(target, next);
  };

  return {
    group,
    orders,
    loading,
    connectionMode,
    usingLocalFallback,
    refresh,
    advanceDemoStage,
  };
}
