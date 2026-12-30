"use client";

import React, { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, Clock, RefreshCw, Search } from "lucide-react";
import { DietMark } from "@/components/DietMark";
import { FoodThumbnail } from "@/components/FoodThumbnail";
import { useVendorOrders } from "@/hooks/useVendorOrders";
import { STATUS_DISPLAY } from "@/hooks/useLiveTickets";

type ActiveFilter = "all" | "placed" | "preparing" | "ready";

export default function VendorActiveOrdersPage() {
  const { vendor_id } = useParams<{ vendor_id: string }>();
  const vendorId = decodeURIComponent(vendor_id);
  const { orders, loading, updatingOrderId, notice, refresh, advanceOrder } =
    useVendorOrders(vendorId);

  const [filter, setFilter] = useState<ActiveFilter>("all");
  const [query, setQuery] = useState("");

  const activeOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      const isActive =
        o.status === "placed" || o.status === "preparing" || o.status === "ready";
      if (!isActive) return false;
      if (filter !== "all" && o.status !== filter) return false;
      if (q) {
        const matches =
          o.kotCode.toLowerCase().includes(q) ||
          o.tableNumber.toLowerCase().includes(q) ||
          o.receiptCode.toLowerCase().includes(q) ||
          o.items.some((i) => i.name.toLowerCase().includes(q));
        if (!matches) return false;
      }
      return true;
    });
  }, [orders, filter, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="mono-num text-[11px] font-semibold uppercase tracking-widest text-[#C84B31]">
            LIVE KITCHEN DISPATCH
          </span>
          <h2 className="font-serif text-3xl font-bold">Active Orders</h2>
        </div>
        <button
          type="button"
          onClick={refresh}
          className="mono-num inline-flex items-center gap-1.5 rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-3 py-2 text-xs font-medium"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Sync Queue</span>
        </button>
      </div>

      {notice && (
        <div className="rounded-[4px] border border-[#2D5A43] bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#2D5A43]">
          {notice}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-nowrap sm:flex-wrap gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
          {(["all", "placed", "preparing", "ready"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`min-h-[40px] shrink-0 mono-num px-3 py-1.5 rounded-[4px] border text-[11px] font-semibold uppercase ${
                filter === st
                  ? "border-[#1E1B18] bg-[#1E1B18] text-[#FAF8F4]"
                  : "border-[#EAE4DA] bg-[#FFFFFF] text-[#1E1B18]"
              }`}
            >
              {st === "all" ? "All Active" : STATUS_DISPLAY[st]}
            </button>
          ))}
        </div>

        <div className="min-h-[42px] flex items-center gap-2 rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-3 py-1.5 w-full sm:w-auto sm:min-w-[220px]">
          <Search className="h-3.5 w-3.5 text-[#6B645C] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter KOT, table, dish..."
            className="w-full min-w-0 bg-transparent text-xs focus:outline-none"
          />
        </div>
      </div>

      {activeOrders.length === 0 ? (
        <div className="border border-dashed border-[#D6CFC2] bg-[#FFFFFF] rounded-[4px] p-10 text-center text-xs text-[#6B645C]">
          No matching active orders in your kitchen queue.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeOrders.map((ord) => (
            <article
              key={ord.id}
              className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-[#EAE4DA] pb-2.5">
                  <div>
                    <span className="mono-num text-base font-bold text-[#C84B31]">
                      {ord.kotCode}
                    </span>
                    <span className="ml-2 mono-num text-xs font-semibold text-[#1E1B18]">
                      · {ord.tableNumber}
                    </span>
                  </div>
                  <span className="mono-num text-[10px] font-semibold uppercase px-2 py-0.5 rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4]">
                    {STATUS_DISPLAY[ord.status]}
                  </span>
                </div>

                {ord.fireDelayMinutes > 0 && ord.status === "placed" && (
                  <div className="mt-2.5 rounded-[4px] border border-[#C98A1C] bg-[#FAF8F4] px-2.5 py-1 text-[11px] mono-num text-[#C98A1C] font-semibold flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" />
                    <span>PREPSYNC: HOLD +{ord.fireDelayMinutes}M</span>
                  </div>
                )}

                <ul className="mt-3 space-y-2">
                  {ord.items.map((item, idx) => (
                    <li
                      key={`${item.productId}-${idx}`}
                      className="flex items-center justify-between gap-2 text-xs border-b border-dashed border-[#EAE4DA] pb-1.5 last:border-none"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FoodThumbnail
                          productId={item.productId}
                          alt={item.name}
                          size="sm"
                        />
                        <DietMark isVeg={item.isVeg} size="sm" />
                        <div className="min-w-0">
                          <div className="font-semibold truncate">
                            {item.name} ×{item.quantity}
                          </div>
                          {item.modifierSummary && (
                            <div className="mono-num text-[10px] text-[#6B645C] truncate">
                              {item.modifierSummary}
                            </div>
                          )}
                        </div>
                      </div>
                      <span className="mono-num font-semibold shrink-0">
                        ₹{item.price * item.quantity}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-3 border-t border-dashed border-[#D6CFC2] flex flex-wrap items-center justify-between gap-3">
                <span className="mono-num text-xs font-bold">
                  Subtotal ₹{ord.subtotal}
                </span>
                <div className="flex-1 min-w-[180px]">
                  {ord.status === "placed" && (
                    <button
                      type="button"
                      disabled={updatingOrderId === ord.id}
                      onClick={() => advanceOrder(ord.id, "preparing")}
                      className="min-h-[44px] stamp-btn w-full bg-[#C84B31] text-[#FFFFFF] py-2 px-3 text-xs font-semibold disabled:opacity-50"
                    >
                      {updatingOrderId === ord.id
                        ? "Updating..."
                        : "Accept & Start Cooking"}
                    </button>
                  )}
                  {ord.status === "preparing" && (
                    <button
                      type="button"
                      disabled={updatingOrderId === ord.id}
                      onClick={() => advanceOrder(ord.id, "ready")}
                      className="min-h-[44px] stamp-btn w-full bg-[#2D5A43] text-[#FFFFFF] py-2 px-3 text-xs font-semibold disabled:opacity-50"
                    >
                      {updatingOrderId === ord.id
                        ? "Syncing..."
                        : "Mark Ready for Pickup"}
                    </button>
                  )}
                  {ord.status === "ready" && (
                    <button
                      type="button"
                      disabled={updatingOrderId === ord.id}
                      onClick={() => advanceOrder(ord.id, "delivered")}
                      className="min-h-[44px] stamp-btn w-full bg-[#1E1B18] text-[#FAF8F4] py-2 px-3 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>
                        {updatingOrderId === ord.id
                          ? "Closing..."
                          : "Confirm Picked Up"}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
