"use client";

import { useCallback, useEffect, useState } from "react";
import {
  mergeWithLiveLedger,
  recordOrderStatusChange,
  subscribeLiveSync,
} from "@/lib/live-sync";
import { STATUS_DISPLAY } from "@/hooks/useLiveTickets";
import type { OrderDTO, OrderStatus } from "@/types/manomay";

export function useVendorOrders(vendorId: string) {
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fetchOrders = useCallback(
    async (withSpinner = false) => {
      if (withSpinner) setLoading(true);
      try {
        const res = await fetch(
          `/api/orders?shopId=${encodeURIComponent(vendorId)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const data = await res.json();
          const scopedOrders = ((data.orders ?? []) as OrderDTO[]).filter(
            (o) => o.shopId === vendorId
          );
          setOrders(
            mergeWithLiveLedger(scopedOrders, { shopId: vendorId })
          );
        } else {
          setOrders(mergeWithLiveLedger([], { shopId: vendorId }));
        }
      } catch {
        // Keep existing state during transient network glitches
      } finally {
        if (withSpinner) setLoading(false);
      }
    },
    [vendorId]
  );

  useEffect(() => {
    void fetchOrders(true);

    const es = new EventSource(
      `/api/events/stream?shopId=${encodeURIComponent(vendorId)}`
    );
    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data);
        if (parsed.type === "order_updated") {
          void fetchOrders(false);
        }
      } catch {
        // Ignore keepalive heartbeats
      }
    };

    const unsubSync = subscribeLiveSync(() => {
      setOrders((prev) => mergeWithLiveLedger(prev, { shopId: vendorId }));
    });

    const poll = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchOrders(false);
      }
    }, 10_000);

    return () => {
      es.close();
      unsubSync();
      clearInterval(poll);
    };
  }, [vendorId, fetchOrders]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(t);
  }, [notice]);

  const advanceOrder = useCallback(
    async (orderId: string, nextStatus: OrderStatus) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;

      setNotice(null);
      setUpdatingOrderId(orderId);
      const nowIso = new Date().toISOString();

      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status: nextStatus, updatedAt: nowIso } : o
        )
      );
      recordOrderStatusChange(target, nextStatus);

      try {
        const res = await fetch("/api/orders", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId, status: nextStatus }),
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          setNotice(err.error || "Unable to update order status on server.");
          void fetchOrders(false);
          return;
        }

        const data = await res.json();
        if (data.order) {
          setOrders((prev) =>
            prev.map((o) => (o.id === orderId ? data.order : o))
          );
        }
        setNotice(
          `${target.kotCode} updated to "${STATUS_DISPLAY[nextStatus]}" and synced live.`
        );
      } finally {
        setUpdatingOrderId(null);
      }
    },
    [orders, fetchOrders]
  );

  return {
    orders,
    loading,
    updatingOrderId,
    notice,
    setNotice,
    refresh: () => fetchOrders(true),
    advanceOrder,
  };
}
