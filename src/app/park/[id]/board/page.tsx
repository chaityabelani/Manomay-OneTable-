"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Flame, Tv } from "lucide-react";
import type { OrderDTO } from "@/types/manomay";

export default function ParkTvBoardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [parkName, setParkName] = useState("Manomay Chowk · Indiranagar");
  const [tvBoardEnabled, setTvBoardEnabled] = useState(true);
  const [exitHref, setExitHref] = useState("/");

  useEffect(() => {
    const from = new URLSearchParams(window.location.search).get("from");
    if (from === "admin") {
      setExitHref("/admin");
      return;
    }
    if (from === "vendor") {
      setExitHref("/vendor");
      return;
    }
    fetch("/api/auth/role")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const role = d?.session?.role;
        if (role === "super-admin") setExitHref("/admin");
        else if (role === "vendor") setExitHref("/vendor");
        else if (role === "customer") setExitHref("/home");
      })
      .catch(() => {});
  }, []);

  const fetchBoard = async () => {
    const res = await fetch(`/api/orders?parkId=${encodeURIComponent(id)}`);
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders ?? []);
      if (data.parkName) setParkName(data.parkName);
      if (typeof data.tvBoardEnabled === "boolean") {
        setTvBoardEnabled(data.tvBoardEnabled);
      }
    }
  };

  useEffect(() => {
    fetchBoard();
    const es = new EventSource("/api/events/stream");
    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data);
        if (parsed.type === "order_updated") fetchBoard();
      } catch {
        // Ignore keepalive
      }
    };
    const interval = setInterval(fetchBoard, 10_000);
    return () => {
      es.close();
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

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
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold mt-1">
            {parkName}
          </h1>
        </div>
        <Link
          href={exitHref}
          className="stamp-btn inline-flex items-center gap-1.5 bg-[#FCFBF7] px-3.5 py-2 text-xs font-semibold"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>EXIT TV BOARD</span>
        </Link>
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
