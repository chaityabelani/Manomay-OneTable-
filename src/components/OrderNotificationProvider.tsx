"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { OrderToast } from "@/components/OrderToast";
import { subscribeLiveSync } from "@/lib/live-sync";
import { useCartStore } from "@/store/useCartStore";
import type { NotificationDTO } from "@/types/manomay";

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

export function OrderNotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const tableNumber = useCartStore((s) => s.tableNumber);
  const [toasts, setToasts] = useState<NotificationDTO[]>([]);
  const [history, setHistory] = useState<NotificationDTO[]>([]);
  const seenIds = useRef<Set<string>>(new Set());

  const enqueueToast = (notif: NotificationDTO) => {
    if (seenIds.current.has(notif.id)) return;
    seenIds.current.add(notif.id);
    setHistory((prev) => [notif, ...prev].slice(0, 20));
    setToasts((prev) => [notif, ...prev].slice(0, 3));
  };

  useEffect(() => {
    if (!tableNumber || pathname === "/" || pathname === "/login") return;

    const url = `/api/events/stream?table=${encodeURIComponent(tableNumber)}`;
    const es = new EventSource(url);

    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data);
        if (parsed.type === "order_updated" && parsed.payload) {
          enqueueToast(parsed.payload as NotificationDTO);
        }
      } catch {
        // Ignore keepalive parse errors
      }
    };

    const unsubSync = subscribeLiveSync((msg) => {
      if (msg.type === "status_updated") {
        enqueueToast(msg.notification);
      }
    });

    return () => {
      es.close();
      unsubSync();
    };
  }, [tableNumber, pathname]);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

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
