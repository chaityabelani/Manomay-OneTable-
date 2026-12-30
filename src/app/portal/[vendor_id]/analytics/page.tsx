"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { BarChart3, Package, TrendingUp } from "lucide-react";
import { useVendorOrders } from "@/hooks/useVendorOrders";
import type { ProductDTO } from "@/types/manomay";

export default function VendorStallStatisticsPage() {
  const { vendor_id } = useParams<{ vendor_id: string }>();
  const vendorId = decodeURIComponent(vendor_id);
  const { orders } = useVendorOrders(vendorId);
  const [products, setProducts] = useState<ProductDTO[]>([]);

  useEffect(() => {
    fetch("/api/vendor/catalog", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.products) setProducts(d.products);
      })
      .catch(() => {});
  }, [vendorId]);

  const stats = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== "cancelled");
    const gross = validOrders.reduce((s, o) => s + o.subtotal, 0);
    const avgOrder =
      validOrders.length > 0 ? Math.round(gross / validOrders.length) : 0;
    const pendingCount = validOrders.filter(
      (o) => o.status === "placed" || o.status === "preparing"
    ).length;
    const lowStockCount = products.filter(
      (p) => !p.isAvailable || (p.stockCount ?? 50) < 10
    ).length;

    const skuTotals = new Map<string, { rev: number; qty: number }>();
    for (const o of validOrders) {
      for (const item of o.items) {
        const cur = skuTotals.get(item.name) ?? { rev: 0, qty: 0 };
        skuTotals.set(item.name, {
          rev: cur.rev + item.price * item.quantity,
          qty: cur.qty + item.quantity,
        });
      }
    }

    const topSkus = Array.from(skuTotals.entries())
      .map(([name, info]) => ({ name, ...info }))
      .sort((a, b) => b.rev - a.rev)
      .slice(0, 6);

    // Bucket orders across the last 7 calendar days
    const now = new Date();
    const dayBuckets = new Map<string, number>();
    const labels: Array<{ key: string; label: string }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      dayBuckets.set(key, 0);
      labels.push({
        key,
        label: i === 0 ? "Today" : `T-${i}`,
      });
    }

    for (const ord of validOrders) {
      const dayKey = new Date(ord.createdAt).toISOString().slice(0, 10);
      if (dayBuckets.has(dayKey)) {
        dayBuckets.set(dayKey, (dayBuckets.get(dayKey) ?? 0) + ord.subtotal);
      }
    }

    const dailySeries = labels.map((l) => ({
      day: l.label,
      rev: dayBuckets.get(l.key) ?? 0,
    }));

    const statusCounts = {
      placed: orders.filter((o) => o.status === "placed").length,
      preparing: orders.filter((o) => o.status === "preparing").length,
      ready: orders.filter((o) => o.status === "ready").length,
      delivered: orders.filter((o) => o.status === "delivered").length,
      cancelled: orders.filter((o) => o.status === "cancelled").length,
    };

    return {
      gross,
      avgOrder,
      pendingCount,
      lowStockCount,
      topSkus,
      dailySeries,
      statusCounts,
    };
  }, [orders, products]);

  const maxDailyRev = Math.max(...stats.dailySeries.map((d) => d.rev), 1);
  const maxSkuRev = stats.topSkus[0]?.rev || 1;

  return (
    <div className="space-y-6">
      <div>
        <span className="mono-num text-[11px] font-semibold uppercase tracking-widest text-[#C84B31]">
          PERFORMANCE & SALES ANALYTICS
        </span>
        <h2 className="font-serif text-3xl font-bold">Stall Statistics</h2>
      </div>

      {/* KPI Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 mono-num">
        <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
          <div className="text-[10px] text-[#6B645C]">GROSS STALL SALES</div>
          <div className="text-2xl font-bold mt-1">₹{stats.gross}</div>
        </div>
        <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
          <div className="text-[10px] text-[#6B645C]">AVG ORDER VALUE</div>
          <div className="text-2xl font-bold text-[#2D5A43] mt-1">
            ₹{stats.avgOrder}
          </div>
        </div>
        <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
          <div className="text-[10px] text-[#6B645C]">PENDING KOTS</div>
          <div className="text-2xl font-bold text-[#C84B31] mt-1">
            {stats.pendingCount}
          </div>
        </div>
        <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
          <div className="text-[10px] text-[#6B645C]">86’D / LOW STOCK</div>
          <div className="text-2xl font-bold text-[#C98A1C] mt-1">
            {stats.lowStockCount}
          </div>
        </div>
      </section>

      {/* 7-Day Revenue Trend + Top Selling SKUs */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5">
          <div className="flex items-center justify-between mb-1">
            <h3 className="font-serif text-xl font-bold flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#C84B31]" />
              <span>7-Day Revenue Trend</span>
            </h3>
          </div>
          <p className="text-xs text-[#6B645C] mb-4">
            Daily gross stall sales (INR)
          </p>

          <div className="flex items-end justify-between gap-1 sm:gap-2 h-44 pt-4 border-b border-[#1E1B18]">
            {stats.dailySeries.map((pt) => {
              const pct = Math.max(10, Math.round((pt.rev / maxDailyRev) * 100));
              return (
                <div
                  key={pt.day}
                  className="flex-1 min-w-0 flex flex-col items-center justify-end h-full gap-1.5"
                >
                  <span className="mono-num text-[9px] sm:text-[10px] text-[#6B645C] truncate max-w-full">
                    ₹{pt.rev}
                  </span>
                  <div
                    style={{ height: `${pct}%` }}
                    className={`w-full max-w-[36px] rounded-t-[2px] border border-[#1E1B18] ${
                      pt.day === "Today" ? "bg-[#C84B31]" : "bg-[#2D5A43]"
                    }`}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between gap-1 sm:gap-2 pt-2 mono-num text-[9px] sm:text-[10px] text-[#6B645C]">
            {stats.dailySeries.map((pt) => (
              <span key={pt.day} className="flex-1 text-center truncate">
                {pt.day}
              </span>
            ))}
          </div>
        </div>

        <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 space-y-4">
          <div>
            <h3 className="font-serif text-xl font-bold flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#2D5A43]" />
              <span>Top Selling Dishes</span>
            </h3>
            <p className="text-xs text-[#6B645C]">
              Live unit volume & revenue by dish for this stall
            </p>
          </div>

          {stats.topSkus.length === 0 ? (
            <div className="rounded-[4px] border border-dashed border-[#D6CFC2] bg-[#FAF8F4] p-6 text-xs text-[#6B645C]">
              No completed or active orders recorded for this stall yet.
            </div>
          ) : (
            <div className="space-y-3">
              {stats.topSkus.map((sku) => {
                const widthPct = Math.max(8, Math.round((sku.rev / maxSkuRev) * 100));
                return (
                  <div key={sku.name} className="space-y-1">
                    <div className="flex justify-between gap-2 text-xs">
                      <span className="font-semibold truncate min-w-0">
                        {sku.name}{" "}
                        <span className="mono-num text-[#6B645C]">
                          ({sku.qty} sold)
                        </span>
                      </span>
                      <span className="mono-num font-bold shrink-0">₹{sku.rev}</span>
                    </div>
                    <div className="h-2.5 w-full rounded-[2px] bg-[#FAF8F4] border border-[#EAE4DA] overflow-hidden">
                      <div
                        style={{ width: `${widthPct}%` }}
                        className="h-full bg-[#2D5A43]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Order Fulfillment Funnel */}
      <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 space-y-3">
        <h3 className="font-serif text-lg font-bold flex items-center gap-2">
          <Package className="h-4 w-4 text-[#C84B31]" />
          <span>Order Lifecycle Breakdown</span>
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mono-num text-xs">
          {(
            [
              ["Placed", stats.statusCounts.placed, "text-[#C84B31]"],
              ["Preparing", stats.statusCounts.preparing, "text-[#C98A1C]"],
              ["Ready", stats.statusCounts.ready, "text-[#2D5A43]"],
              ["Delivered", stats.statusCounts.delivered, "text-[#1E1B18]"],
              ["Cancelled", stats.statusCounts.cancelled, "text-[#6B645C]"],
            ] as const
          ).map(([label, count, colorClass]) => (
            <div
              key={label}
              className="rounded-[4px] border border-[#EAE4DA] bg-[#FAF8F4] p-3"
            >
              <div className="text-[10px] uppercase text-[#6B645C]">{label}</div>
              <div className={`text-xl font-bold mt-1 ${colorClass}`}>
                {count}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
