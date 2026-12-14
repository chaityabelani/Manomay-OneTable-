"use client";

import { useCallback, useEffect, useState } from "react";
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

export function useLiveTickets({ groupId, tableNumber }: UseLiveTicketsOptions) {
  const [group, setGroup] = useState<OrderGroupDTO | null>(null);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [connectionMode, setConnectionMode] = useState<"live" | "polling">("live");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      if (groupId && !tableNumber) {
        const res = await fetch(
          `/api/orders?groupId=${encodeURIComponent(groupId)}`
        );
        if (res.ok) {
          const data = await res.json();
          setGroup(data.group ?? null);
          setOrders(data.group?.orders ?? []);
          return;
        }
      }

      const tbl = tableNumber || "TBL-08";
      const res = await fetch(`/api/orders?table=${encodeURIComponent(tbl)}`);
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [groupId, tableNumber]);

  useEffect(() => {
    let active = true;
    refresh();

    const streamUrl = tableNumber
      ? `/api/events/stream?table=${encodeURIComponent(tableNumber)}`
      : "/api/events/stream";

    const es = new EventSource(streamUrl);
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    es.onopen = () => {
      if (!active) return;
      setConnectionMode("live");
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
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
              // New order pushed — re-hydrate full DTO list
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
        // Ignore heartbeat keepalive
      }
    };

    // Automatic long-polling fallback if SSE drops across serverless instances
    es.onerror = () => {
      if (!active) return;
      setConnectionMode("polling");
      if (!pollTimer) {
        pollTimer = setInterval(refresh, 4000);
      }
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      active = false;
      es.close();
      if (pollTimer) clearInterval(pollTimer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh, tableNumber]);

  return { group, orders, loading, connectionMode, refresh };
}
