"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, Flame, RefreshCw, Utensils } from "lucide-react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { DietMark } from "@/components/DietMark";
import { ThumbDock } from "@/components/ThumbDock";
import { useCartStore } from "@/store/useCartStore";
import type { OrderDTO, OrderGroupDTO } from "@/types/manomay";

function ConfirmationContent() {
  const searchParams = useSearchParams();
  const lastGroupId = useCartStore((s) => s.lastGroupId);
  const storeTable = useCartStore((s) => s.tableNumber);

  const queryGroupId = searchParams.get("groupId");
  const queryTable = searchParams.get("table");

  const [group, setGroup] = useState<OrderGroupDTO | null>(null);
  const [tableOrders, setTableOrders] = useState<OrderDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const targetGroup = queryGroupId || lastGroupId;
      if (targetGroup && !queryTable) {
        const res = await fetch(
          `/api/orders?groupId=${encodeURIComponent(targetGroup)}`
        );
        if (res.ok) {
          const data = await res.json();
          setGroup(data.group);
          setTableOrders(data.group?.orders ?? []);
          setLoading(false);
          return;
        }
      }

      const tbl = queryTable || storeTable || "TBL-08";
      const res = await fetch(`/api/orders?table=${encodeURIComponent(tbl)}`);
      if (res.ok) {
        const data = await res.json();
        setTableOrders(data.orders ?? []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
    const timer = setInterval(fetchStatus, 8000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryGroupId, queryTable, lastGroupId]);

  const statusBadge = (status: OrderDTO["status"]) => {
    switch (status) {
      case "ready":
        return "border-[#2D5A43] bg-[#2D5A43] text-[#FCFBF7]";
      case "preparing":
        return "border-[#C98A1C] bg-[#F6F3EC] text-[#C98A1C]";
      case "delivered":
        return "border-[#1C1917] bg-[#1C1917] text-[#FCFBF7]";
      default:
        return "border-[#C84B31] bg-[#F6F3EC] text-[#C84B31]";
    }
  };

  return (
    <main className="mx-auto max-w-4xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Unified Parent Receipt Header */}
      <section className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1C1917] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-[#2D5A43]" />
              <span className="mono-num text-xs font-semibold uppercase tracking-widest text-[#2D5A43]">
                UNIFIED ORDERGROUP DISPATCHED
              </span>
            </div>
            <h1 className="mt-2 font-serif text-3xl font-bold text-[#1C1917]">
              {group ? `Receipt ${group.receiptCode}` : `Live Table Tickets · ${queryTable || storeTable}`}
            </h1>
            <p className="mt-1 text-xs text-[#44403C]">
              Each stall received an autonomous Kitchen Order Ticket (KOT). Live alerts
              trigger automatically when a counter marks READY.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchStatus}
              className="mono-num inline-flex items-center gap-1.5 rounded-[4px] border border-[#1C1917] bg-[#F6F3EC] px-3 py-1.5 text-xs font-medium"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>SYNC STATUS</span>
            </button>
            <Link
              href="/vendor"
              className="stamp-btn inline-flex items-center gap-1.5 bg-[#1C1917] text-[#FCFBF7] px-3.5 py-1.5 text-xs font-semibold"
            >
              <Utensils className="h-3.5 w-3.5" />
              <span>OPEN VENDOR KDS</span>
            </Link>
          </div>
        </div>

        {group && (
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 mono-num text-xs">
            <div className="rounded-[4px] border border-[#D6CFC2] bg-[#F6F3EC] p-2.5">
              <div className="text-[10px] text-[#6B645C]">TABLE</div>
              <div className="font-bold text-sm">{group.tableNumber}</div>
            </div>
            <div className="rounded-[4px] border border-[#D6CFC2] bg-[#F6F3EC] p-2.5">
              <div className="text-[10px] text-[#6B645C]">PREPSYNC</div>
              <div className="font-bold text-sm uppercase">
                {group.pickupMode === "together" ? "TOGETHER" : "AS READY"}
              </div>
            </div>
            <div className="rounded-[4px] border border-[#D6CFC2] bg-[#F6F3EC] p-2.5">
              <div className="text-[10px] text-[#6B645C]">PAYMENT</div>
              <div className="font-bold text-sm uppercase text-[#2D5A43]">
                {group.paymentStatus}
              </div>
            </div>
            <div className="rounded-[4px] border border-[#D6CFC2] bg-[#F6F3EC] p-2.5">
              <div className="text-[10px] text-[#6B645C]">GRAND TOTAL</div>
              <div className="font-bold text-sm text-[#C84B31]">
                ₹{group.grandTotal}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Split Child KOT Slips */}
      <section className="space-y-4">
        <h2 className="mono-num text-xs font-semibold uppercase tracking-widest text-[#6B645C]">
          SPLIT PER-STALL KITCHEN TICKETS ({tableOrders.length})
        </h2>

        {tableOrders.length === 0 && !loading ? (
          <div className="broadsheet-card p-8 text-center">
            <p className="font-serif text-lg font-semibold">
              No active KOTs found for this table yet.
            </p>
            <Link
              href="/menu"
              className="stamp-btn mt-4 inline-block bg-[#C84B31] text-[#FCFBF7] px-5 py-2 text-xs font-semibold"
            >
              ORDER FROM MENU
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tableOrders.map((ord) => (
              <div
                key={ord.id}
                className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 border-b border-[#D6CFC2] pb-3">
                    <div>
                      <span className="mono-num text-xs font-bold text-[#C84B31]">
                        {ord.kotCode}
                      </span>
                      <div className="font-serif text-lg font-bold text-[#1C1917]">
                        {ord.stallNumber} · {ord.shopName}
                      </div>
                    </div>
                    <span
                      className={`mono-num text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-[4px] border ${statusBadge(
                        ord.status
                      )}`}
                    >
                      {ord.status}
                    </span>
                  </div>

                  {/* PrepSync & ETA */}
                  <div className="mt-3 flex items-center justify-between text-xs mono-num text-[#6B645C]">
                    <span className="inline-flex items-center gap-1.5">
                      {(ord.status === "placed" || ord.status === "preparing") && (
                        <span className="h-2 w-2 rounded-full bg-[#C84B31] anim-simmer-pulse" />
                      )}
                      <Clock className="h-3.5 w-3.5" />
                      EST READY IN {ord.estimatedReadyMinutes}M
                    </span>
                    {ord.fireDelayMinutes > 0 && (
                      <span className="inline-flex items-center gap-1 text-[#C98A1C] font-semibold">
                        <Flame className="h-3.5 w-3.5" />
                        HELD +{ord.fireDelayMinutes}M
                      </span>
                    )}
                  </div>

                  <ul className="mt-3 space-y-2">
                    {ord.items.map((item, idx) => (
                      <li
                        key={`${item.productId}-${idx}`}
                        className="flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <DietMark isVeg={item.isVeg} size="sm" />
                          <span className="font-medium text-[#1C1917]">
                            {item.name} ×{item.quantity}
                          </span>
                        </div>
                        <span className="mono-num font-semibold">
                          ₹{item.price * item.quantity}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 pt-3 ticket-tear flex items-center justify-between mono-num text-xs">
                  <span className="text-[#6B645C]">
                    {ord.receiptCode} · {ord.tableNumber}
                  </span>
                  <span className="font-bold text-[#1C1917]">
                    TICKET ₹{ord.totalAmount}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export default function ConfirmationPage() {
  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1E1B18] pb-24">
      <BroadsheetHeader />
      <Suspense
        fallback={
          <div className="mx-auto max-w-4xl px-6 py-12 mono-num text-xs">
            LOADING KITCHEN TICKETS…
          </div>
        }
      >
        <ConfirmationContent />
      </Suspense>
      <ThumbDock />
    </div>
  );
}
