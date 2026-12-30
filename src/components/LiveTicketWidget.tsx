"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, UtensilsCrossed } from "lucide-react";
import { DietMark } from "@/components/DietMark";
import { FoodThumbnail } from "@/components/FoodThumbnail";
import { STATUS_DISPLAY, useLiveTickets } from "@/hooks/useLiveTickets";
import { useCartStore } from "@/store/useCartStore";
import type { OrderDTO } from "@/types/manomay";

export function LiveTicketWidget() {
  const parkId = useCartStore((s) => s.parkId) || "park-indiranagar-01";
  const tableNumber = useCartStore((s) => s.tableNumber) || "TBL-08";
  const { orders, loading, connectionMode } = useLiveTickets({
    tableNumber,
    parkId,
  });

  const displayOrders = orders.slice(0, 3);
  const totalFood = displayOrders.reduce((sum, o) => sum + o.subtotal, 0);
  const receiptCode = displayOrders[0]?.receiptCode;

  const statusTone = (status: OrderDTO["status"]) => {
    if (status === "ready") return "text-[#2D5A43]";
    if (status === "preparing") return "text-[#C98A1C]";
    if (status === "cancelled") return "text-[#C84B31]";
    return "text-[#1E1B18]";
  };

  return (
    <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-[#1C1917] bg-[#F6F3EC] p-5 sm:p-8 flex flex-col justify-between">
      <div className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-4 sm:p-5">
        <div className="flex items-center justify-between border-b border-[#1C1917] pb-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#2D5A43] anim-simmer-pulse" />
            <span className="mono-num text-xs font-semibold uppercase tracking-widest">
              {connectionMode === "live" ? "LIVE KITCHEN SLIP" : "SYNCING SLIP"}
            </span>
          </div>
          <span className="mono-num text-xs font-semibold bg-[#1C1917] text-[#FCFBF7] px-2 py-0.5 rounded-[4px]">
            {tableNumber}
          </span>
        </div>

        {loading && displayOrders.length === 0 ? (
          <div className="py-10 text-center mono-num text-xs text-[#6B645C]">
            CHECKING ACTIVE TABLE TICKETS…
          </div>
        ) : displayOrders.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <UtensilsCrossed className="h-6 w-6 text-[#6B645C] mx-auto" />
            <div className="font-serif text-lg font-semibold text-[#1E1B18]">
              No active tickets for {tableNumber}
            </div>
            <p className="text-xs text-[#6B645C]">
              Place an order from the menu to track live stall KOTs here.
            </p>
            <Link
              href={`/menu?table=${encodeURIComponent(tableNumber.replace("TBL-", ""))}`}
              className="stamp-btn inline-flex items-center gap-1.5 bg-[#C84B31] text-[#FFFFFF] px-4 py-2 text-xs font-semibold"
            >
              Browse Kitchens →
            </Link>
          </div>
        ) : (
          <>
            {displayOrders.map((ord, idx) => (
              <div
                key={ord.id}
                className={`py-4 ${idx > 0 ? "ticket-tear" : ""}`}
              >
                <div className="flex items-center justify-between text-[11px] mono-num uppercase tracking-wider text-[#6B645C]">
                  <span>
                    {ord.stallNumber} · {ord.shopName}
                  </span>
                  <span className={`font-semibold ${statusTone(ord.status)}`}>
                    {STATUS_DISPLAY[ord.status]} · EST{" "}
                    {String(ord.estimatedReadyMinutes).padStart(2, "0")}M
                  </span>
                </div>

                <div className="mt-2.5 space-y-2">
                  {ord.items.map((item, itemIdx) => (
                    <div
                      key={`${item.productId}-${itemIdx}`}
                      className="flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FoodThumbnail
                          productId={item.productId}
                          alt={item.name}
                          size="sm"
                        />
                        <div className="flex items-center gap-1.5 min-w-0">
                          <DietMark isVeg={item.isVeg} size="sm" />
                          <span className="font-serif text-sm font-semibold truncate">
                            {item.name} ×{item.quantity}
                          </span>
                        </div>
                      </div>
                      <span className="mono-num text-sm font-semibold shrink-0">
                        ₹{item.price * item.quantity}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            <div className="border-t border-[#1C1917] pt-3 flex items-center justify-between">
              <span className="mono-num text-xs font-semibold uppercase tracking-wider">
                1 CHECKOUT → {displayOrders.length} VENDOR ORDER
                {displayOrders.length > 1 ? "S" : ""}
              </span>
              <span className="mono-num text-lg font-bold text-[#C84B31]">
                ₹{totalFood}
              </span>
            </div>
          </>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between text-xs text-[#6B645C]">
        <span className="mono-num">
          {receiptCode ? `PARENT ORDERGROUP · ${receiptCode}` : "READY FOR ORDERING"}
        </span>
        <Link
          href={`/confirmation?table=${encodeURIComponent(
            tableNumber
          )}&park=${encodeURIComponent(parkId)}`}
          className="mono-num inline-flex items-center gap-1 font-semibold text-[#1C1917] hover:text-[#C84B31]"
        >
          <span>INSPECT LIVE RECEIPT</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
