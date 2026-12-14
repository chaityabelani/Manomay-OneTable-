"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Download,
  Flame,
  Power,
  RefreshCw,
  ScanLine,
} from "lucide-react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { DietMark } from "@/components/DietMark";
import type { OrderDTO, OrderStatus, ProductDTO, ShopDTO } from "@/types/manomay";

export default function VendorKdsPage() {
  const [shops, setShops] = useState<ShopDTO[]>([]);
  const [selectedShopId, setSelectedShopId] = useState<string>("all");
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [tab, setTab] = useState<"kds" | "stock">("kds");
  const [loading, setLoading] = useState(true);

  const loadData = async (shopFilter = selectedShopId) => {
    setLoading(true);
    try {
      const [ordRes, catRes] = await Promise.all([
        fetch(`/api/orders?shopId=${encodeURIComponent(shopFilter)}`),
        fetch(`/api/vendor/catalog?shopId=${encodeURIComponent(shopFilter)}`),
      ]);
      if (ordRes.ok) {
        const d = await ordRes.json();
        setOrders(d.orders ?? []);
      }
      if (catRes.ok) {
        const c = await catRes.json();
        setShops(c.shops ?? []);
        setProducts(c.products ?? []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(selectedShopId);
    const es = new EventSource("/api/events/stream");
    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data);
        if (parsed.type === "order_updated") {
          loadData(selectedShopId);
        }
      } catch {
        // Ignore keepalive
      }
    };
    return () => es.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedShopId]);

  const advanceOrder = async (orderId: string, nextStatus: OrderStatus) => {
    const res = await fetch("/api/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, status: nextStatus }),
    });
    if (res.ok) {
      await loadData(selectedShopId);
    }
  };

  const toggle86 = async (productId: string, nextAvailable: boolean) => {
    const res = await fetch("/api/vendor/catalog", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "toggle_86",
        productId,
        isAvailable: nextAvailable,
      }),
    });
    if (res.ok) {
      await loadData(selectedShopId);
    }
  };

  const updateRush = async (shopId: string, offset: number) => {
    const res = await fetch("/api/vendor/catalog", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "set_rush",
        shopId,
        rushMinutesOffset: offset,
      }),
    });
    if (res.ok) {
      await loadData(selectedShopId);
    }
  };

  const activeShop = shops.find((s) => s.id === selectedShopId);

  return (
    <div className="min-h-screen bg-[#F6F3EC] text-[#1C1917]">
      <BroadsheetHeader />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Vendor KDS Masthead */}
        <section className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-5 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <span className="mono-num text-[11px] font-semibold uppercase tracking-widest text-[#C84B31]">
                AUTONOMOUS STALL KDS · REAL-TIME SSE DISPATCH
              </span>
              <h1 className="mt-1 font-serif text-3xl font-bold text-[#1C1917]">
                Kitchen Display & Stock Control
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/vendor/scan"
                className="stamp-btn inline-flex items-center gap-1.5 bg-[#2D5A43] text-[#FCFBF7] px-3.5 py-2 text-xs font-semibold"
              >
                <ScanLine className="h-3.5 w-3.5" />
                <span>AI MENU SCANNER</span>
              </Link>

              <a
                href={`/api/vendor/export?shopId=${encodeURIComponent(selectedShopId)}`}
                className="stamp-btn inline-flex items-center gap-1.5 bg-[#FCFBF7] text-[#1C1917] px-3.5 py-2 text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5" />
                <span>SETTLEMENT .XLSX</span>
              </a>

              <button
                type="button"
                onClick={() => loadData(selectedShopId)}
                className="mono-num inline-flex items-center gap-1.5 rounded-[4px] border border-[#1C1917] bg-[#F6F3EC] px-3 py-2 text-xs font-medium"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                <span>REFRESH</span>
              </button>
            </div>
          </div>

          {/* Stall Selector + Tab Bar */}
          <div className="mt-5 pt-4 border-t border-[#D6CFC2] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedShopId("all")}
                className={`mono-num px-3 py-1.5 rounded-[4px] border text-xs font-medium ${
                  selectedShopId === "all"
                    ? "border-[#1C1917] bg-[#1C1917] text-[#FCFBF7]"
                    : "border-[#D6CFC2] bg-[#F6F3EC]"
                }`}
              >
                ALL STALLS
              </button>
              {shops.map((shop) => (
                <button
                  key={shop.id}
                  type="button"
                  onClick={() => setSelectedShopId(shop.id)}
                  className={`mono-num px-3 py-1.5 rounded-[4px] border text-xs font-medium ${
                    selectedShopId === shop.id
                      ? "border-[#1C1917] bg-[#1C1917] text-[#FCFBF7]"
                      : "border-[#D6CFC2] bg-[#F6F3EC]"
                  }`}
                >
                  {shop.stallNumber} · {shop.name}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTab("kds")}
                className={`mono-num px-3 py-1.5 rounded-[4px] border text-xs font-semibold ${
                  tab === "kds"
                    ? "border-[#C84B31] bg-[#C84B31] text-[#FCFBF7]"
                    : "border-[#D6CFC2] bg-[#FCFBF7]"
                }`}
              >
                KOT QUEUE ({orders.length})
              </button>
              <button
                type="button"
                onClick={() => setTab("stock")}
                className={`mono-num px-3 py-1.5 rounded-[4px] border text-xs font-semibold ${
                  tab === "stock"
                    ? "border-[#C84B31] bg-[#C84B31] text-[#FCFBF7]"
                    : "border-[#D6CFC2] bg-[#FCFBF7]"
                }`}
              >
                86’D STOCK & RUSH ({products.length})
              </button>
            </div>
          </div>

          {/* Rush-Hour ETA Throttling for Selected Stall */}
          {activeShop && (
            <div className="mt-4 rounded-[4px] border border-[#D6CFC2] bg-[#F6F3EC] p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="mono-num text-xs">
                <span className="font-semibold">RUSH-HOUR ETA THROTTLE:</span>{" "}
                Currently adding +{activeShop.rushMinutesOffset}m to {activeShop.name}
              </div>
              <div className="flex items-center gap-1.5">
                {[0, 5, 10, 15].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => updateRush(activeShop.id, mins)}
                    className={`mono-num px-2.5 py-1 rounded-[4px] border text-xs ${
                      activeShop.rushMinutesOffset === mins
                        ? "border-[#1C1917] bg-[#1C1917] text-[#FCFBF7]"
                        : "border-[#D6CFC2] bg-[#FCFBF7]"
                    }`}
                  >
                    +{mins}M
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {tab === "kds" ? (
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {orders.map((ord) => (
              <div
                key={ord.id}
                className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between border-b border-[#D6CFC2] pb-2.5">
                    <div>
                      <span className="mono-num text-sm font-bold text-[#C84B31]">
                        {ord.kotCode}
                      </span>
                      <span className="mono-num ml-2 text-xs font-semibold bg-[#1C1917] text-[#FCFBF7] px-2 py-0.5 rounded-[4px]">
                        {ord.tableNumber}
                      </span>
                    </div>
                    <span className="mono-num text-[11px] uppercase font-semibold text-[#6B645C]">
                      {ord.status}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] mono-num text-[#6B645C]">
                    <span>
                      {ord.stallNumber} · {ord.shopName}
                    </span>
                    <span>{ord.receiptCode}</span>
                  </div>

                  {ord.fireDelayMinutes > 0 && ord.status === "placed" && (
                    <div className="mt-2 rounded-[4px] border border-[#C98A1C] bg-[#F6F3EC] px-2.5 py-1 text-[11px] mono-num text-[#C98A1C] font-semibold flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      <span>PREPSYNC: HOLD +{ord.fireDelayMinutes}M FOR GROUP</span>
                    </div>
                  )}

                  <ul className="mt-3 space-y-2">
                    {ord.items.map((item, idx) => (
                      <li
                        key={`${item.productId}-${idx}`}
                        className="flex items-start justify-between gap-2 text-xs border-b border-dashed border-[#D6CFC2] pb-1.5 last:border-none"
                      >
                        <div className="flex items-start gap-2">
                          <div className="pt-0.5">
                            <DietMark isVeg={item.isVeg} size="sm" />
                          </div>
                          <div>
                            <div className="font-semibold text-[#1C1917]">
                              {item.name} ×{item.quantity}
                            </div>
                            {item.modifierSummary && (
                              <div className="mono-num text-[10px] text-[#6B645C]">
                                {item.modifierSummary}
                              </div>
                            )}
                          </div>
                        </div>
                        <span className="mono-num font-semibold">
                          ₹{item.price * item.quantity}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* KDS State Action Buttons */}
                <div className="mt-4 pt-3 ticket-tear flex items-center gap-2">
                  {ord.status === "placed" && (
                    <button
                      type="button"
                      onClick={() => advanceOrder(ord.id, "preparing")}
                      className="stamp-btn flex-1 bg-[#C98A1C] text-[#FCFBF7] py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <Flame className="h-3.5 w-3.5" />
                      <span>FIRE ON LINE</span>
                    </button>
                  )}

                  {ord.status === "preparing" && (
                    <button
                      type="button"
                      onClick={() => advanceOrder(ord.id, "ready")}
                      className="stamp-btn flex-1 bg-[#2D5A43] text-[#FCFBF7] py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>MARK READY + ALERT</span>
                    </button>
                  )}

                  {ord.status === "ready" && (
                    <button
                      type="button"
                      onClick={() => advanceOrder(ord.id, "delivered")}
                      className="stamp-btn flex-1 bg-[#1C1917] text-[#FCFBF7] py-2 text-xs font-semibold"
                    >
                      HAND OFF (DELIVERED)
                    </button>
                  )}

                  {ord.status === "delivered" && (
                    <div className="w-full text-center mono-num text-xs font-semibold text-[#6B645C] py-1.5">
                      COMPLETED & PICKED UP
                    </div>
                  )}
                </div>
              </div>
            ))}
          </section>
        ) : (
          <section className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1C1917] bg-[#F6F3EC] mono-num text-[11px] uppercase tracking-wider text-[#6B645C]">
                  <th className="p-3">Dish</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Price</th>
                  <th className="p-3">Prep</th>
                  <th className="p-3 text-right">86’d Kill Switch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6CFC2] text-xs">
                {products.map((prod) => (
                  <tr key={prod.id}>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <DietMark isVeg={prod.isVeg} size="sm" />
                        <span className="font-serif text-sm font-semibold">
                          {prod.name}
                        </span>
                      </div>
                    </td>
                    <td className="p-3 mono-num text-[#6B645C]">{prod.category}</td>
                    <td className="p-3 mono-num font-semibold">₹{prod.price}</td>
                    <td className="p-3 mono-num">{prod.estimatedPrepMinutes}m</td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggle86(prod.id, !prod.isAvailable)}
                        className={`mono-num inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1 text-xs font-semibold ${
                          prod.isAvailable
                            ? "border-[#2D5A43] bg-[#F6F3EC] text-[#2D5A43]"
                            : "border-[#C84B31] bg-[#C84B31] text-[#FCFBF7]"
                        }`}
                      >
                        <Power className="h-3 w-3" />
                        <span>{prod.isAvailable ? "IN STOCK" : "86’D SOLD OUT"}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </main>
    </div>
  );
}
