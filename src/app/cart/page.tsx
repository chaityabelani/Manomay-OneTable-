"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Minus, Plus, RefreshCw, Trash2 } from "lucide-react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { DietMark } from "@/components/DietMark";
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

  useEffect(() => {
    setMounted(true);
  }, []);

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

  return (
    <div className="min-h-screen bg-[#F6F3EC] text-[#1C1917]">
      <BroadsheetHeader />
      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/menu"
            className="mono-num inline-flex items-center gap-1.5 text-xs font-medium text-[#6B645C] hover:text-[#1C1917]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>ADD MORE DISHES</span>
          </Link>
          <span className="mono-num text-xs font-semibold bg-[#1C1917] text-[#FCFBF7] px-2.5 py-1 rounded-[4px]">
            {mounted ? tableNumber : "TBL-08"}
          </span>
        </div>

        {/* Shared Table Tab Pull Banner */}
        {sharedTab.length > 0 && (
          <div className="border border-[#2D5A43] bg-[#FCFBF7] rounded-[4px] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="mono-num text-xs font-semibold text-[#2D5A43]">
                SHARED TABLE TAB · {sharedTab.length} ITEM(S) FROM TABLEMATES
              </div>
              <p className="text-xs text-[#44403C] mt-0.5">
                Pull items tagged by friends on {tableNumber} into this unified checkout.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadSharedTab}
                className="mono-num inline-flex items-center gap-1 rounded-[4px] border border-[#D6CFC2] px-2.5 py-1.5 text-xs"
              >
                <RefreshCw className={`h-3 w-3 ${loadingTab ? "animate-spin" : ""}`} />
                <span>REFRESH</span>
              </button>
              <button
                type="button"
                onClick={mergeSharedTab}
                className="stamp-btn bg-[#2D5A43] text-[#FCFBF7] px-3 py-1.5 text-xs font-semibold"
              >
                MERGE INTO TICKET
              </button>
            </div>
          </div>
        )}

        <section className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-5 sm:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1C1917] pb-4">
            <div>
              <span className="mono-num text-[11px] uppercase tracking-widest text-[#6B645C]">
                CROSS-SHOP ZUSTAND TICKET
              </span>
              <h1 className="font-serif text-3xl font-bold text-[#1C1917]">
                Unified Table Ticket
              </h1>
            </div>
            <span className="mono-num text-xs font-semibold text-[#C84B31]">
              {shopGroups.length} VENDOR SUB-TICKET{shopGroups.length === 1 ? "" : "S"}
            </span>
          </div>

          {!mounted || items.length === 0 ? (
            <div className="py-12 text-center">
              <p className="font-serif text-xl font-semibold text-[#1C1917]">
                Your table ticket is empty.
              </p>
              <p className="mt-1 text-xs text-[#6B645C]">
                Combine items across stalls and dispatch them in one checkout.
              </p>
              <Link
                href="/menu"
                className="stamp-btn mt-5 inline-flex items-center gap-2 bg-[#C84B31] text-[#FCFBF7] px-5 py-2.5 text-xs font-semibold"
              >
                <span>BROWSE FOOD PARK MENU</span>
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
                      <span className="mono-num text-[11px] font-semibold uppercase tracking-wider text-[#C84B31]">
                        {group.stallNumber}
                      </span>
                      <h2 className="font-serif text-xl font-bold text-[#1C1917]">
                        {group.shopName}
                      </h2>
                    </div>
                    <span className="mono-num text-xs text-[#6B645C]">
                      EST {String(group.maxPrepMinutes).padStart(2, "0")}M · SUBTOTAL ₹
                      {group.subtotal}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {group.items.map((item) => (
                      <div
                        key={item.lineKey}
                        className="flex items-center justify-between gap-3 rounded-[4px] border border-[#D6CFC2] bg-[#F6F3EC] p-3"
                      >
                        <div className="flex items-start gap-2.5">
                          <div className="pt-1">
                            <DietMark isVeg={item.isVeg} />
                          </div>
                          <div>
                            <div className="font-serif text-base font-semibold text-[#1C1917]">
                              {item.name}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#6B645C] mono-num">
                              <span>₹{item.price} EACH</span>
                              <span>·</span>
                              <span>DINER: {item.dinerName}</span>
                              {item.modifierSummary && (
                                <>
                                  <span>·</span>
                                  <span>{item.modifierSummary}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="inline-flex items-center rounded-[4px] border border-[#1C1917] bg-[#FCFBF7]">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.lineKey, -1)}
                              aria-label="Decrease quantity"
                              className="p-1.5 hover:bg-[#F6F3EC]"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="mono-num px-2.5 text-xs font-semibold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.lineKey, 1)}
                              aria-label="Increase quantity"
                              className="p-1.5 hover:bg-[#F6F3EC]"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>

                          <span className="mono-num w-14 text-right text-sm font-bold">
                            ₹{item.price * item.quantity}
                          </span>

                          <button
                            type="button"
                            onClick={() => removeItem(item.lineKey)}
                            aria-label="Remove item"
                            className="p-1 text-[#6B645C] hover:text-[#C84B31]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              <div className="border-t border-[#1C1917] pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="mono-num text-xs text-[#6B645C]">
                    1 CHECKOUT → {shopGroups.length} AUTONOMOUS KITCHEN TICKET
                    {shopGroups.length > 1 ? "S" : ""}
                  </div>
                  <div className="mono-num text-2xl font-bold text-[#1C1917] mt-0.5">
                    Food Subtotal: ₹{subtotal}
                  </div>
                </div>

                <Link
                  href="/checkout"
                  className="stamp-btn inline-flex items-center justify-center gap-2 bg-[#C84B31] text-[#FCFBF7] px-6 py-3 text-sm font-semibold"
                >
                  <span>PROCEED TO SPLIT CHECKOUT</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
