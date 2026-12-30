"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Minus, Plus, RefreshCw, Trash2 } from "lucide-react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { DietMark } from "@/components/DietMark";
import { FoodThumbnail } from "@/components/FoodThumbnail";
import { ThumbDock } from "@/components/ThumbDock";
import { useCartStore } from "@/store/useCartStore";
import type { SharedTabItem } from "@/types/manomay";

export default function CartPage() {
  const {
    parkId,
    tableNumber,
    items,
    updateQuantity,
    removeItem,
    addItem,
    getItemsByShop,
    getSubtotal,
  } = useCartStore();

  const [mounted, setMounted] = useState(false);
  const [sharedTab, setSharedTab] = useState<SharedTabItem[]>([]);
  const [loadingTab, setLoadingTab] = useState(false);
  const [closedShopIds, setClosedShopIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    fetch(`/api/vendors/options?parkId=${encodeURIComponent(parkId)}`, {
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!Array.isArray(d?.shops)) return;
        const closed = new Set<string>(
          d.shops
            .filter(
              (s: { isOpen?: boolean; verificationStatus?: string }) =>
                s.isOpen === false || s.verificationStatus === "suspended"
            )
            .map((s: { id: string }) => s.id)
        );
        setClosedShopIds(closed);
      })
      .catch(() => {});
  }, [mounted, parkId]);

  const loadSharedTab = async () => {
    setLoadingTab(true);
    try {
      const res = await fetch(
        `/api/table-tab?parkId=${encodeURIComponent(parkId)}&table=${encodeURIComponent(
          tableNumber
        )}`
      );
      if (res.ok) {
        const data = await res.json();
        setSharedTab(data.session?.sharedTab ?? []);
      }
    } finally {
      setLoadingTab(false);
    }
  };

  useEffect(() => {
    if (mounted) {
      loadSharedTab();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, tableNumber]);

  const mergeSharedTab = () => {
    for (const tabItem of sharedTab) {
      addItem(
        {
          id: tabItem.productId,
          parkId,
          shopId: tabItem.shopId,
          name: tabItem.name,
          description: "",
          category: "Shared Tab",
          price: tabItem.price,
          isVeg: tabItem.isVeg,
          isAvailable: true,
          estimatedPrepMinutes: tabItem.estimatedPrepMinutes,
          verifiedByVendor: true,
        },
        {
          id: tabItem.shopId,
          name: tabItem.shopName,
          stallNumber: tabItem.stallNumber,
        },
        {
          dinerName: tabItem.dinerName,
          modifierSummary: tabItem.modifierSummary,
        }
      );
    }
  };

  const shopGroups = mounted ? getItemsByShop() : [];
  const subtotal = mounted ? getSubtotal() : 0;
  const closedGroups = shopGroups.filter((g) => closedShopIds.has(g.shopId));
  const hasClosedStalls = closedGroups.length > 0;

  const removeClosedStallItems = () => {
    for (const item of items) {
      if (closedShopIds.has(item.shopId)) {
        removeItem(item.lineKey);
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1E1B18] pb-[calc(7.5rem+env(safe-area-inset-bottom))]">
      <BroadsheetHeader />
      <main className="mx-auto max-w-3xl px-4 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href={`/menu?park=${encodeURIComponent(parkId)}&table=${encodeURIComponent(
              (tableNumber || "TBL-08").replace("TBL-", "")
            )}`}
            className="mono-num inline-flex items-center gap-1.5 text-xs font-medium text-[#6B645C] hover:text-[#1E1B18]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>BACK TO PLATES</span>
          </Link>
          <span className="mono-num text-xs font-semibold bg-[#1E1B18] text-[#FAF8F4] px-2.5 py-1 rounded-[4px]">
            {mounted ? tableNumber : "TBL-08"}
          </span>
        </div>

        {sharedTab.length > 0 && (
          <div className="border border-[#2D5A43] bg-[#FFFFFF] rounded-[4px] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="mono-num text-xs font-semibold text-[#2D5A43]">
                SHARED TABLE TAB · {sharedTab.length} ITEM(S) FROM TABLEMATES
              </div>
              <p className="text-xs text-[#6B645C] mt-0.5">
                Merge items added by friends on {tableNumber}.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadSharedTab}
                className="min-h-[40px] mono-num inline-flex items-center gap-1 rounded-[4px] border border-[#EAE4DA] px-3 text-xs"
              >
                <RefreshCw className={`h-3 w-3 ${loadingTab ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={mergeSharedTab}
                className="min-h-[40px] stamp-btn bg-[#2D5A43] text-[#FFFFFF] px-3.5 text-xs font-semibold"
              >
                Merge Tab
              </button>
            </div>
          </div>
        )}

        <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4 sm:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1E1B18] pb-4">
            <div>
              <span className="mono-num text-[11px] uppercase tracking-widest text-[#6B645C]">
                YOUR TABLE TRAY
              </span>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#1E1B18]">
                Unified Ticket
              </h1>
            </div>
            <span className="mono-num text-xs font-semibold text-[#C84B31]">
              {shopGroups.length} KITCHEN{shopGroups.length === 1 ? "" : "S"}
            </span>
          </div>

          {hasClosedStalls && (
            <div className="mt-4 rounded-[4px] border border-[#C84B31] bg-[#FAF8F4] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#C84B31]">
                <span className="font-semibold">
                  Stall Closed:{" "}
                  {closedGroups.map((g) => g.shopName).join(", ")}{" "}
                  {closedGroups.length === 1 ? "is" : "are"} not accepting orders right now.
                </span>{" "}
                Remove items from closed stalls to place your remaining order.
              </div>
              <button
                type="button"
                onClick={removeClosedStallItems}
                className="mono-num rounded-[4px] bg-[#C84B31] text-[#FFFFFF] px-3 py-1.5 text-xs font-semibold"
              >
                Remove Closed Items
              </button>
            </div>
          )}

          {!mounted || items.length === 0 ? (
            <div className="py-12 text-center">
              <p className="font-serif text-xl font-semibold text-[#1E1B18]">
                Your tray is empty.
              </p>
              <p className="mt-1 text-xs text-[#6B645C]">
                Add dishes from any stall and pay once in the thumb dock.
              </p>
              <Link
                href={`/menu?park=${encodeURIComponent(parkId)}&table=${encodeURIComponent(
                  (tableNumber || "TBL-08").replace("TBL-", "")
                )}`}
                className="min-h-[48px] stamp-btn mt-5 inline-flex items-center gap-2 bg-[#C84B31] text-[#FFFFFF] px-5 text-xs font-semibold"
              >
                <span>Explore Today’s Kitchens</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <div>
              {shopGroups.map((group, idx) => (
                <div
                  key={group.shopId}
                  className={`py-5 ${idx > 0 ? "ticket-tear" : ""}`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="mono-num text-[11px] font-semibold uppercase tracking-wider text-[#C84B31]">
                          {group.stallNumber}
                        </span>
                        {closedShopIds.has(group.shopId) && (
                          <span className="mono-num text-[10px] font-semibold uppercase rounded-[4px] bg-[#C84B31] text-[#FFFFFF] px-1.5 py-0.5">
                            STALL CLOSED
                          </span>
                        )}
                      </div>
                      <h2 className="font-serif text-xl font-bold text-[#1E1B18]">
                        {group.shopName}
                      </h2>
                    </div>
                    <span className="mono-num text-xs text-[#6B645C]">
                      ~{group.maxPrepMinutes}m · ₹{group.subtotal}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {group.items.map((item) => (
                      <div
                        key={item.lineKey}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[4px] border border-[#EAE4DA] bg-[#FAF8F4] p-3 sm:p-3.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <FoodThumbnail productId={item.productId} alt={item.name} size="sm" />
                          <div className="flex items-start gap-2 min-w-0">
                            <div className="pt-1 shrink-0">
                              <DietMark isVeg={item.isVeg} />
                            </div>
                            <div className="min-w-0">
                              <div className="font-serif text-base font-semibold text-[#1E1B18] break-words">
                                {item.name}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#6B645C] mono-num">
                                <span>₹{item.price}</span>
                                <span>·</span>
                                <span>{item.dinerName}</span>
                                {item.modifierSummary && (
                                  <>
                                    <span>·</span>
                                    <span>{item.modifierSummary}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-2.5 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#EAE4DA]">
                          <div className="min-h-[44px] inline-flex items-center rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF]">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.lineKey, -1)}
                              aria-label="Decrease quantity"
                              className="h-11 w-10 flex items-center justify-center hover:bg-[#FAF8F4]"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="mono-num px-2 text-xs font-bold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.lineKey, 1)}
                              aria-label="Increase quantity"
                              className="h-11 w-10 flex items-center justify-center hover:bg-[#FAF8F4]"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <span className="mono-num w-14 text-right text-sm font-bold">
                            ₹{item.price * item.quantity}
                          </span>

                          <button
                            type="button"
                            onClick={() => removeItem(item.lineKey)}
                            aria-label="Remove item"
                            className="h-11 w-9 flex items-center justify-center text-[#6B645C] hover:text-[#C84B31]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              <div className="border-t border-[#1E1B18] pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="mono-num text-xs text-[#6B645C]">
                    1 PAYMENT → {shopGroups.length} SPLIT KITCHEN TICKET
                    {shopGroups.length > 1 ? "S" : ""}
                  </div>
                  <div className="mono-num text-2xl font-bold text-[#1E1B18] mt-0.5">
                    Subtotal ₹{subtotal}
                  </div>
                </div>

                {hasClosedStalls ? (
                  <button
                    type="button"
                    disabled
                    className="min-h-[48px] rounded-[4px] border border-[#C84B31]/60 bg-[#FAF8F4] px-6 text-xs mono-num font-semibold text-[#C84B31] cursor-not-allowed"
                  >
                    Remove Closed Stall Items to Checkout
                  </button>
                ) : (
                  <Link
                    href="/checkout"
                    className="min-h-[48px] stamp-btn inline-flex items-center justify-center gap-2 bg-[#C84B31] text-[#FFFFFF] px-6 text-sm font-semibold"
                  >
                    <span>Continue to Checkout</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </div>
          )}
        </section>
      </main>
      <ThumbDock />
    </div>
  );
}
