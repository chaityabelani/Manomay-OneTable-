"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Power,
  RefreshCw,
} from "lucide-react";
import { DietMark } from "@/components/DietMark";
import { FoodThumbnail } from "@/components/FoodThumbnail";
import { useVendorOrders } from "@/hooks/useVendorOrders";
import { STATUS_DISPLAY } from "@/hooks/useLiveTickets";
import type { ShopDTO } from "@/types/manomay";

export default function VendorDashboardPage() {
  const { vendor_id } = useParams<{ vendor_id: string }>();
  const vendorId = decodeURIComponent(vendor_id);
  const { orders, loading, updatingOrderId, notice, refresh, advanceOrder } =
    useVendorOrders(vendorId);

  const [shop, setShop] = useState<ShopDTO | null>(null);
  const [availableBalance, setAvailableBalance] = useState(0);
  const [togglingOpen, setTogglingOpen] = useState(false);
  const [togglingVegOnly, setTogglingVegOnly] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/vendor/catalog", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/vendor/payouts", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
    ])
      .then(([cat, pay]) => {
        if (cat?.shops?.[0]) setShop(cat.shops[0]);
        if (pay?.ledger) setAvailableBalance(pay.ledger.availableBalance ?? 0);
      })
      .catch(() => {});
  }, [vendorId]);

  const metrics = useMemo(() => {
    const valid = orders.filter((o) => o.status !== "cancelled");
    const gross = valid.reduce((sum, o) => sum + o.subtotal, 0);
    const active = valid.filter(
      (o) => o.status === "placed" || o.status === "preparing" || o.status === "ready"
    );
    const completed = valid.filter((o) => o.status === "delivered");
    return { gross, active, completedCount: completed.length };
  }, [orders]);

  useEffect(() => {
    if (!actionNotice) return;
    const t = setTimeout(() => setActionNotice(null), 4500);
    return () => clearTimeout(t);
  }, [actionNotice]);

  const updateRush = async (mins: number) => {
    setActionError(null);
    const res = await fetch("/api/vendor/catalog", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_rush", rushMinutesOffset: mins }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setActionError(data.error || "Failed to update prep ETA offset.");
      return;
    }
    if (data.shop) {
      setShop(data.shop);
      setActionNotice(`Prep ETA rush offset set to +${mins}m.`);
    }
  };

  const toggleOpen = async () => {
    if (!shop || togglingOpen) return;
    setActionError(null);
    setTogglingOpen(true);
    const nextOpen = !shop.isOpen;
    try {
      const res = await fetch("/api/vendor/catalog", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_profile", isOpen: nextOpen }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.shop) {
        setActionError(data.error || "Failed to update stall Open/Closed status.");
        return;
      }
      setShop(data.shop);
      setActionNotice(
        data.shop.isOpen
          ? "Stall is now OPEN — accepting live customer orders."
          : "Stall is now CLOSED — ordering from your counter is blocked for diners."
      );
    } catch {
      setActionError("Network error while updating stall status.");
    } finally {
      setTogglingOpen(false);
    }
  };

  const toggleVegOnly = async () => {
    if (!shop || togglingVegOnly) return;
    setActionError(null);
    setTogglingVegOnly(true);
    const nextVegOnly = !shop.isVegOnly;
    try {
      const res = await fetch("/api/vendor/catalog", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_profile",
          isVegOnly: nextVegOnly,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.shop) {
        setActionError(data.error || "Failed to update kitchen dietary type.");
        return;
      }
      setShop(data.shop);
      setActionNotice(
        data.shop.isVegOnly
          ? "Counter marked as PURE VEG kitchen."
          : "Counter marked as VEG & NON-VEG kitchen."
      );
    } catch {
      setActionError("Network error while updating dietary type.");
    } finally {
      setTogglingVegOnly(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="mono-num text-[11px] font-semibold uppercase tracking-widest text-[#C84B31]">
            ISOLATED VENDOR OVERVIEW
          </span>
          <h2 className="font-serif text-3xl font-bold">
            {shop ? shop.name : "Kitchen Dashboard"}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {shop && (
            <>
              <button
                type="button"
                disabled={togglingVegOnly}
                onClick={toggleVegOnly}
                className={`mono-num inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-2 text-xs font-semibold disabled:opacity-60 ${
                  shop.isVegOnly
                    ? "border-[#2D5A43] bg-[#FFFFFF] text-[#2D5A43]"
                    : "border-[#1E1B18] bg-[#FFFFFF] text-[#1E1B18]"
                }`}
              >
                <DietMark isVeg={shop.isVegOnly} size="sm" />
                <span>{shop.isVegOnly ? "PURE VEG" : "VEG + NON-VEG"}</span>
              </button>
              <button
                type="button"
                disabled={togglingOpen}
                onClick={toggleOpen}
                className={`mono-num inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-2 text-xs font-semibold disabled:opacity-60 ${
                  shop.isOpen
                    ? "border-[#2D5A43] bg-[#2D5A43] text-[#FAF8F4]"
                    : "border-[#C84B31] bg-[#C84B31] text-[#FFFFFF]"
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                <span>
                  {togglingOpen
                    ? "SAVING..."
                    : shop.isOpen
                      ? "STALL OPEN"
                      : "STALL CLOSED"}
                </span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={refresh}
            className="mono-num inline-flex items-center gap-1.5 rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-3 py-2 text-xs font-medium"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {shop && !shop.isOpen && (
        <div className="rounded-[4px] border border-[#C84B31] bg-[#FFFFFF] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#C84B31]">
          <span className="font-semibold">
            YOUR STALL IS CURRENTLY CLOSED — Customer menus and checkout block new orders until you reopen.
          </span>
          <button
            type="button"
            disabled={togglingOpen}
            onClick={toggleOpen}
            className="mono-num rounded-[4px] bg-[#2D5A43] text-[#FAF8F4] px-3 py-1 font-semibold"
          >
            Reopen Stall
          </button>
        </div>
      )}

      {actionError && (
        <div className="rounded-[4px] border border-[#C84B31] bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#C84B31]">
          {actionError}
        </div>
      )}

      {(actionNotice || notice) && (
        <div className="rounded-[4px] border border-[#2D5A43] bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#2D5A43]">
          {actionNotice || notice}
        </div>
      )}

      {/* KPI Row */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 mono-num">
        <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
          <div className="text-[10px] text-[#6B645C]">STALL GROSS SALES</div>
          <div className="text-2xl font-bold mt-1">₹{metrics.gross}</div>
        </div>
        <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
          <div className="text-[10px] text-[#6B645C]">WITHDRAWABLE</div>
          <div className="text-2xl font-bold text-[#2D5A43] mt-1">
            ₹{availableBalance}
          </div>
        </div>
        <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
          <div className="text-[10px] text-[#6B645C]">ACTIVE KOTS</div>
          <div className="text-2xl font-bold text-[#C84B31] mt-1">
            {metrics.active.length}
          </div>
        </div>
        <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
          <div className="text-[10px] text-[#6B645C]">COMPLETED</div>
          <div className="text-2xl font-bold mt-1">{metrics.completedCount}</div>
        </div>
      </section>

      {/* Rush-Hour ETA Control */}
      {shop && (
        <section className="rounded-[4px] border border-[#EAE4DA] bg-[#FFFFFF] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="mono-num text-xs flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#C98A1C]" />
            <span>
              <strong>RUSH THROTTLE:</strong> +{shop.rushMinutesOffset}m added to your prep ETA
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {[0, 5, 10, 15].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => updateRush(mins)}
                className={`mono-num px-3 py-1 rounded-[4px] border text-xs font-medium ${
                  shop.rushMinutesOffset === mins
                    ? "border-[#1E1B18] bg-[#1E1B18] text-[#FAF8F4]"
                    : "border-[#EAE4DA] bg-[#FAF8F4]"
                }`}
              >
                +{mins}m
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Live Incoming Preview */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-xl font-bold flex items-center gap-2">
            <Flame className="h-4 w-4 text-[#C84B31]" />
            <span>Active Queue Snapshot</span>
          </h3>
          <Link
            href={`/portal/${encodeURIComponent(vendorId)}/orders/active`}
            className="mono-num inline-flex items-center gap-1 text-xs font-semibold text-[#C84B31] hover:underline"
          >
            <span>Open Full Active Queue</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {metrics.active.length === 0 ? (
          <div className="border border-dashed border-[#D6CFC2] bg-[#FFFFFF] rounded-[4px] p-8 text-center text-xs text-[#6B645C]">
            No active orders right now. New consumer tickets for your stall will pop up automatically.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {metrics.active.slice(0, 4).map((ord) => (
              <div
                key={ord.id}
                className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="mono-num text-sm font-bold text-[#C84B31]">
                      {ord.kotCode} · {ord.tableNumber}
                    </span>
                    <span className="mono-num text-[10px] font-semibold uppercase px-2 py-0.5 rounded-[4px] border border-[#1E1B18]">
                      {STATUS_DISPLAY[ord.status]}
                    </span>
                  </div>
                  <ul className="mt-3 space-y-1.5">
                    {ord.items.map((item, idx) => (
                      <li
                        key={`${item.productId}-${idx}`}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <FoodThumbnail
                            productId={item.productId}
                            alt={item.name}
                            size="sm"
                          />
                          <DietMark isVeg={item.isVeg} size="sm" />
                          <span className="font-medium truncate">
                            {item.name} ×{item.quantity}
                          </span>
                        </span>
                        <span className="mono-num font-semibold shrink-0">
                          ₹{item.price * item.quantity}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-2 border-t border-dashed border-[#EAE4DA]">
                  {ord.status === "placed" && (
                    <button
                      type="button"
                      disabled={updatingOrderId === ord.id}
                      onClick={() => advanceOrder(ord.id, "preparing")}
                      className="stamp-btn w-full bg-[#C84B31] text-[#FFFFFF] py-2 text-xs font-semibold"
                    >
                      Accept & Start Cooking
                    </button>
                  )}
                  {ord.status === "preparing" && (
                    <button
                      type="button"
                      disabled={updatingOrderId === ord.id}
                      onClick={() => advanceOrder(ord.id, "ready")}
                      className="stamp-btn w-full bg-[#2D5A43] text-[#FFFFFF] py-2 text-xs font-semibold"
                    >
                      Mark Ready for Pickup
                    </button>
                  )}
                  {ord.status === "ready" && (
                    <button
                      type="button"
                      disabled={updatingOrderId === ord.id}
                      onClick={() => advanceOrder(ord.id, "delivered")}
                      className="stamp-btn w-full bg-[#1E1B18] text-[#FAF8F4] py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Confirm Picked Up</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
