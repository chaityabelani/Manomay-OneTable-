"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, Flame, RefreshCw } from "lucide-react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { DietMark } from "@/components/DietMark";
import { FoodThumbnail } from "@/components/FoodThumbnail";
import { ThumbDock } from "@/components/ThumbDock";
import { STATUS_DISPLAY, useLiveTickets } from "@/hooks/useLiveTickets";
import { useCartStore } from "@/store/useCartStore";
import type { OrderDTO } from "@/types/manomay";

function ConfirmationContent() {
  const searchParams = useSearchParams();
  const lastGroupId = useCartStore((s) => s.lastGroupId);
  const storeTable = useCartStore((s) => s.tableNumber);

  const queryGroupId = searchParams.get("groupId");
  const queryTable = searchParams.get("table");

  const {
    group,
    orders: tableOrders,
    loading,
    connectionMode,
    usingLocalFallback,
    refresh,
    advanceDemoStage,
  } = useLiveTickets({
    groupId: queryGroupId || lastGroupId,
    tableNumber: queryTable || (!queryGroupId && !lastGroupId ? storeTable : null),
  });

  const statusBadge = (status: OrderDTO["status"]) => {
    switch (status) {
      case "ready":
        return "border-[#2D5A43] bg-[#2D5A43] text-[#FCFBF7]";
      case "preparing":
        return "border-[#C98A1C] bg-[#F6F3EC] text-[#C98A1C]";
      case "delivered":
        return "border-[#1C1917] bg-[#1C1917] text-[#FCFBF7]";
      case "cancelled":
        return "border-[#C84B31] bg-[#C84B31] text-[#FCFBF7]";
      default:
        return "border-[#C84B31] bg-[#F6F3EC] text-[#C84B31]";
    }
  };

  const stageIndex = (status: OrderDTO["status"]) => {
    if (status === "placed") return 1;
    if (status === "preparing") return 2;
    if (status === "ready") return 3;
    if (status === "delivered") return 4;
    return 0;
  };

  return (
    <main className="mx-auto max-w-4xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Unified Parent Receipt Header */}
      <section className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1C1917] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#2D5A43] anim-simmer-pulse" />
              <span className="mono-num text-xs font-semibold uppercase tracking-widest text-[#2D5A43]">
                {connectionMode === "live"
                  ? "LIVE STREAM CONNECTED · REAL-TIME KOTS"
                  : "AUTO-SYNC ACTIVE · REAL-TIME KOTS"}
              </span>
            </div>
            <h1 className="mt-2 font-serif text-3xl font-bold text-[#1C1917]">
              {group
                ? `Receipt ${group.receiptCode}`
                : `Live Table Tickets · ${queryTable || storeTable}`}
            </h1>
            <p className="mt-1 text-xs text-[#44403C]">
              Live Kitchen Order Tickets update automatically as stalls receive,
              cook, and mark your dishes ready for pickup.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={refresh}
              className="min-h-[40px] mono-num inline-flex items-center gap-1.5 rounded-[4px] border border-[#1C1917] bg-[#F6F3EC] px-3 py-1.5 text-xs font-medium"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>SYNC NOW</span>
            </button>
            <Link
              href="/menu"
              className="min-h-[40px] stamp-btn inline-flex items-center gap-1.5 bg-[#C84B31] text-[#FCFBF7] px-3.5 py-1.5 text-xs font-semibold"
            >
              <span>ADD DISHES</span>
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

      {/* Split Child KOT Slips with 4-stage live progress & Food Thumbnails */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="mono-num text-xs font-semibold uppercase tracking-widest text-[#6B645C]">
            SPLIT PER-STALL KITCHEN TICKETS ({tableOrders.length})
          </h2>
          {usingLocalFallback && (
            <span className="mono-num text-[11px] text-[#C98A1C]">
              DEMO LOCAL TICKET SYNC
            </span>
          )}
        </div>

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
            {tableOrders.map((ord) => {
              const step = stageIndex(ord.status);
              return (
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
                        {STATUS_DISPLAY[ord.status]}
                      </span>
                    </div>

                    {/* 4-Stage Live Progress Bar */}
                    {ord.status !== "cancelled" && (
                      <div className="mt-3 grid grid-cols-4 gap-1.5">
                        {["Received", "Cooking", "Ready", "Picked Up"].map(
                          (lbl, idx) => {
                            const done = step >= idx + 1;
                            return (
                              <div key={lbl}>
                                <div
                                  className={`h-1.5 rounded-[2px] transition-colors ${
                                    done ? "bg-[#2D5A43]" : "bg-[#EAE4DA]"
                                  }`}
                                />
                                <div
                                  className={`mt-1 mono-num text-[9px] uppercase ${
                                    done
                                      ? "text-[#2D5A43] font-semibold"
                                      : "text-[#9C9488]"
                                  }`}
                                >
                                  {lbl}
                                </div>
                              </div>
                            );
                          }
                        )}
                      </div>
                    )}

                    {/* PrepSync & ETA */}
                    <div className="mt-3 flex items-center justify-between text-xs mono-num text-[#6B645C]">
                      <span className="inline-flex items-center gap-1.5">
                        {(ord.status === "placed" || ord.status === "preparing") && (
                          <span className="h-2 w-2 rounded-full bg-[#C84B31] anim-simmer-pulse" />
                        )}
                        {ord.status === "ready" && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#2D5A43]" />
                        )}
                        <Clock className="h-3.5 w-3.5" />
                        EST {ord.estimatedReadyMinutes}M
                      </span>
                      {ord.fireDelayMinutes > 0 && (
                        <span className="inline-flex items-center gap-1 text-[#C98A1C] font-semibold">
                          <Flame className="h-3.5 w-3.5" />
                          HELD +{ord.fireDelayMinutes}M
                        </span>
                      )}
                    </div>

                    <ul className="mt-3 space-y-2.5">
                      {ord.items.map((item, idx) => (
                        <li
                          key={`${item.productId}-${idx}`}
                          className="flex items-center justify-between gap-3 text-xs border-b border-dashed border-[#EAE4DA] pb-2 last:border-none"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FoodThumbnail
                              productId={item.productId}
                              alt={item.name}
                              size="sm"
                            />
                            <div className="flex items-center gap-1.5 min-w-0">
                              <DietMark isVeg={item.isVeg} size="sm" />
                              <span className="font-medium text-[#1C1917] truncate">
                                {item.name} ×{item.quantity}
                              </span>
                            </div>
                          </div>
                          <span className="mono-num font-semibold shrink-0">
                            ₹{item.price * item.quantity}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-4 pt-3 ticket-tear flex items-center justify-between gap-2 mono-num text-xs">
                    <span className="text-[#6B645C]">
                      {ord.receiptCode} · {ord.tableNumber}
                    </span>

                    <div className="flex items-center gap-2">
                      {usingLocalFallback &&
                        ord.status !== "delivered" &&
                        ord.status !== "cancelled" && (
                          <button
                            type="button"
                            onClick={() => advanceDemoStage(ord.id)}
                            className="rounded-[4px] border border-[#1C1917] bg-[#F6F3EC] px-2 py-1 text-[10px] font-semibold hover:bg-[#1C1917] hover:text-[#FCFBF7]"
                          >
                            SIMULATE NEXT →
                          </button>
                        )}
                      <span className="font-bold text-[#1C1917]">
                        ₹{ord.totalAmount}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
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
