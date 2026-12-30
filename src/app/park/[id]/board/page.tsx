"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Flame, RefreshCw, Tv } from "lucide-react";
import { subscribeLiveSync } from "@/lib/live-sync";
import type { OrderDTO, OrderStatus } from "@/types/manomay";

export default function ParkTvBoardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [parkName, setParkName] = useState("Manomay Food Park");
  const [tvBoardEnabled, setTvBoardEnabled] = useState(true);
  const [connectionMode, setConnectionMode] = useState<"live" | "sync">("live");
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>("");

  const fetchBoard = useCallback(
    async (withSpinner = false) => {
      if (withSpinner) setSyncing(true);
      try {
        const res = await fetch(
          `/api/orders?parkId=${encodeURIComponent(id)}&scope=customer&board=1&_=${Date.now()}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const data = await res.json();
          // Always reflect true live server state on TV Board without local-clock overrides
          setOrders(Array.isArray(data.orders) ? data.orders : []);
          if (data.parkName) setParkName(data.parkName);
          if (typeof data.tvBoardEnabled === "boolean") {
            setTvBoardEnabled(data.tvBoardEnabled);
          }
          setLastSyncedAt(
            new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })
          );
        }
      } catch {
        // Keep current board items during transient glitches
      } finally {
        if (withSpinner) setSyncing(false);
      }
    },
    [id]
  );

  useEffect(() => {
    let active = true;
    void fetchBoard(true);

    const es = new EventSource(
      `/api/events/stream?parkId=${encodeURIComponent(id)}&board=1`
    );
    es.onopen = () => {
      if (active) setConnectionMode("live");
    };
    es.onmessage = (ev) => {
      if (!active) return;
      try {
        const parsed = JSON.parse(ev.data);
        if (parsed.type === "order_updated" && parsed.payload) {
          const { orderId, status, createdAt } = parsed.payload as {
            orderId?: string;
            status?: OrderStatus;
            createdAt?: string;
          };
          if (orderId && status) {
            setOrders((prev) =>
              prev.map((o) =>
                o.id === orderId
                  ? { ...o, status, updatedAt: createdAt || o.updatedAt }
                  : o
              )
            );
          }
          void fetchBoard(false);
        }
      } catch {
        // Ignore keepalive
      }
    };
    es.onerror = () => {
      if (active) setConnectionMode("sync");
    };

    const unsubSync = subscribeLiveSync((msg) => {
      if (!active) return;
      if (msg.type === "status_updated" && msg.order.parkId === id) {
        setOrders((prev) =>
          prev.map((o) => (o.id === msg.order.id ? msg.order : o))
        );
      } else if (msg.type === "orders_placed") {
        const newForPark = msg.orders.filter((o) => o.parkId === id);
        if (newForPark.length > 0) {
          setOrders((prev) => {
            const seen = new Set(prev.map((o) => o.id));
            return [...newForPark.filter((o) => !seen.has(o.id)), ...prev];
          });
        }
      }
      void fetchBoard(false);
    });

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchBoard(false);
      }
    }, 2500);

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void fetchBoard(false);
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      active = false;
      es.close();
      unsubSync();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [id, fetchBoard]);

  const readyOrders = orders.filter((o) => o.status === "ready");
  const preparingOrders = orders.filter(
    (o) => o.status === "preparing" || o.status === "placed"
  );

  return (
    <div className="min-h-screen bg-[#F6F3EC] text-[#1C1917] p-4 sm:p-8">
      <header className="mx-auto max-w-7xl border-b-2 border-[#1C1917] pb-4 mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mono-num text-xs font-semibold uppercase tracking-widest text-[#C84B31] flex items-center gap-2">
            <Tv className="h-4 w-4" />
            <span>MANOMAY FOOD HALL · LIVE TOKEN DISPLAY BOARD</span>
            <span className="inline-flex items-center gap-1 rounded-[4px] border border-[#2D5A43] bg-[#FCFBF7] px-2 py-0.5 text-[10px] text-[#2D5A43]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#2D5A43] anim-simmer-pulse" />
              {connectionMode === "live" ? "LIVE" : "AUTO-SYNC"}
            </span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold mt-1">
            {parkName}
          </h1>
          {lastSyncedAt && (
            <p className="mono-num text-[11px] text-[#6B645C] mt-0.5">
              Updated {lastSyncedAt} · Showing live user pickup status
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchBoard(true)}
            className="stamp-btn inline-flex items-center gap-1.5 bg-[#FCFBF7] px-3.5 py-2 text-xs font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
            <span>SYNC</span>
          </button>
          <Link
            href="/home"
            className="stamp-btn inline-flex items-center gap-1.5 bg-[#1C1917] text-[#FCFBF7] px-3.5 py-2 text-xs font-semibold"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>BACK TO HOME</span>
          </Link>
        </div>
      </header>

      {!tvBoardEnabled ? (
        <main className="mx-auto max-w-3xl border-2 border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-10 text-center space-y-3">
          <Tv className="h-8 w-8 text-[#C84B31] mx-auto" />
          <h2 className="font-serif text-2xl font-bold">
            TV Token Board Disabled
          </h2>
          <p className="text-sm text-[#6B645C]">
            The Food Park Admin has disconnected the Hall TV Token Display for {parkName}.
          </p>
        </main>
      ) : (
        <main className="mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* NOW READY Column */}
        <section className="border-2 border-[#2D5A43] bg-[#FCFBF7] rounded-[4px] p-6">
          <div className="flex items-center justify-between border-b border-[#2D5A43] pb-3 mb-4">
            <div className="flex items-center gap-2 text-[#2D5A43]">
              <CheckCircle2 className="h-6 w-6" />
              <h2 className="font-serif text-2xl font-bold">
                Ready for Pickup
              </h2>
            </div>
            <span className="mono-num text-sm font-bold bg-[#2D5A43] text-[#FCFBF7] px-3 py-1 rounded-[4px]">
              {readyOrders.length} READY
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {readyOrders.map((ord) => (
              <div
                key={ord.id}
                className="border border-[#2D5A43] bg-[#F6F3EC] rounded-[4px] p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="mono-num text-2xl font-bold text-[#2D5A43]">
                    {ord.kotCode}
                  </span>
                  <span className="mono-num text-sm font-bold bg-[#1C1917] text-[#FCFBF7] px-2.5 py-0.5 rounded-[4px]">
                    {ord.tableNumber}
                  </span>
                </div>
                <div className="mt-2 font-serif text-base font-bold">
                  {ord.stallNumber} · {ord.shopName}
                </div>
                <div className="mt-1 mono-num text-xs text-[#6B645C]">
                  {ord.receiptCode} · Collect at counter
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* PREPARING Column */}
        <section className="border-2 border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-6">
          <div className="flex items-center justify-between border-b border-[#1C1917] pb-3 mb-4">
            <div className="flex items-center gap-2 text-[#C98A1C]">
              <Flame className="h-6 w-6" />
              <h2 className="font-serif text-2xl font-bold text-[#1C1917]">
                Firing in Kitchens
              </h2>
            </div>
            <span className="mono-num text-sm font-bold bg-[#C98A1C] text-[#FCFBF7] px-3 py-1 rounded-[4px]">
              {preparingOrders.length} IN QUEUE
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {preparingOrders.map((ord) => (
              <div
                key={ord.id}
                className="border border-[#D6CFC2] bg-[#F6F3EC] rounded-[4px] p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="mono-num text-xl font-bold text-[#1C1917]">
                    {ord.kotCode}
                  </span>
                  <span className="mono-num text-xs font-semibold border border-[#1C1917] px-2 py-0.5 rounded-[4px]">
                    {ord.tableNumber}
                  </span>
                </div>
                <div className="mt-2 font-serif text-base font-semibold">
                  {ord.stallNumber} · {ord.shopName}
                </div>
                <div className="mt-1 mono-num text-xs text-[#C98A1C] font-semibold uppercase">
                  {ord.status} · EST {ord.estimatedReadyMinutes}M
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
      )}
    </div>
  );
}
