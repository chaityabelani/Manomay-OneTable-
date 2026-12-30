"use client";

import React, { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Clock, Flame, ShieldCheck, Users } from "lucide-react";
import { createOrder } from "@/app/actions/order";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { SlideToPay } from "@/components/SlideToPay";
import { recordPlacedOrders } from "@/lib/live-sync";
import { useCartStore } from "@/store/useCartStore";

export default function CheckoutPage() {
  const router = useRouter();
  const {
    parkId,
    tableNumber,
    sessionId,
    items,
    pickupMode,
    settlementMode,
    setPickupMode,
    setSettlementMode,
    getItemsByShop,
    getSubtotal,
    removeItem,
    clearCart,
    setLastOrder,
  } = useCartStore();

  const [mounted, setMounted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [upiId, setUpiId] = useState("");
  const [closedShopIds, setClosedShopIds] = useState<Set<string>>(new Set());
  const [isPending, startTransition] = useTransition();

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

  const shopGroups = mounted ? getItemsByShop() : [];
  const closedGroups = shopGroups.filter((g) => closedShopIds.has(g.shopId));
  const hasClosedStalls = closedGroups.length > 0;

  const removeClosedStallItems = () => {
    for (const item of items) {
      if (closedShopIds.has(item.shopId)) {
        removeItem(item.lineKey);
      }
    }
    setError(null);
  };
  const subtotal = mounted ? getSubtotal() : 0;
  const gstAmount = Math.round(subtotal * 0.05);
  const platformFee = subtotal > 0 ? Math.max(2, Math.round(subtotal * 0.025)) : 0;
  const grandTotal = subtotal + gstAmount + platformFee;

  const maxPrep = shopGroups.reduce(
    (max, g) => Math.max(max, g.maxPrepMinutes),
    0
  );

  const dinerSplits = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      const name = item.dinerName || "Host";
      map.set(name, (map.get(name) ?? 0) + item.price * item.quantity);
    }
    return Array.from(map.entries());
  }, [items]);

  const handleConfirmAndPay = () => {
    if (hasClosedStalls) {
      setError(
        `Order blocked: ${closedGroups.map((g) => g.shopName).join(", ")} ${
          closedGroups.length === 1 ? "is" : "are"
        } currently CLOSED. Remove closed-stall items before paying.`
      );
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await createOrder({
        parkId,
        tableNumber,
        sessionId,
        pickupMode,
        settlementMode,
        items: items.map((i) => ({
          productId: i.productId,
          shopId: i.shopId,
          shopName: i.shopName,
          stallNumber: i.stallNumber,
          name: i.name,
          price: i.price,
          quantity: i.quantity,
          isVeg: i.isVeg,
          estimatedPrepMinutes: i.estimatedPrepMinutes,
          dinerName: i.dinerName,
          modifierSummary: i.modifierSummary,
        })),
        paymentId: `pay_upi_${Date.now().toString(36)}`,
        clearTabAfterOrder: true,
      });

      if (!res.ok) {
        setError(res.error);
        return;
      }

      setLastOrder(res.group.id, res.group.receiptCode, res.group);
      recordPlacedOrders(res.group.orders ?? []);
      clearCart();
      router.push(`/confirmation?groupId=${encodeURIComponent(res.group.id)}`);
    });
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1E1B18] pb-[calc(11.5rem+env(safe-area-inset-bottom))]">
      <BroadsheetHeader />
      <main className="mx-auto max-w-3xl px-4 sm:px-6 py-5 sm:py-8 space-y-5">
        <div className="flex items-center justify-between">
          <Link
            href="/cart"
            className="mono-num inline-flex items-center gap-1.5 text-xs font-medium text-[#6B645C] hover:text-[#1E1B18]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>BACK TO TRAY</span>
          </Link>
          <span className="mono-num text-xs font-semibold bg-[#1E1B18] text-[#FAF8F4] px-2.5 py-1 rounded-[4px]">
            {tableNumber}
          </span>
        </div>

        {!mounted || items.length === 0 ? (
          <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-8 text-center">
            <p className="font-serif text-xl font-bold">
              No plates queued for checkout.
            </p>
            <Link
              href={`/menu?park=${encodeURIComponent(parkId)}&table=${encodeURIComponent(
                (tableNumber || "TBL-08").replace("TBL-", "")
              )}`}
              className="min-h-[48px] stamp-btn mt-4 inline-flex items-center bg-[#C84B31] text-[#FFFFFF] px-5 text-xs font-semibold"
            >
              Browse Kitchens
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Block 1: Single-Sheet Receipt Summary */}
            <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5">
              <div className="flex items-center justify-between border-b border-[#EAE4DA] pb-3">
                <h1 className="font-serif text-2xl font-bold">
                  Single-Sheet Checkout
                </h1>
                <span className="mono-num text-xs font-semibold text-[#C84B31]">
                  {shopGroups.length} KOT{shopGroups.length > 1 ? "S" : ""}
                </span>
              </div>

              <div className="divide-y divide-dashed divide-[#9C9488]">
                {shopGroups.map((g) => (
                  <div key={g.shopId} className="py-3">
                    <div className="flex items-center justify-between text-[11px] mono-num text-[#6B645C]">
                      <span>
                        {g.stallNumber} · {g.shopName}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {g.maxPrepMinutes}m
                      </span>
                    </div>
                    <ul className="mt-1.5 space-y-1">
                      {g.items.map((item) => (
                        <li
                          key={item.lineKey}
                          className="flex items-center justify-between text-xs"
                        >
                          <span>
                            {item.name} ×{item.quantity}
                          </span>
                          <span className="mono-num font-semibold">
                            ₹{item.price * item.quantity}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="border-t border-[#1E1B18] pt-3 space-y-1 text-xs mono-num">
                <div className="flex justify-between text-[#6B645C]">
                  <span>Food Subtotal</span>
                  <span>₹{subtotal}</span>
                </div>
                <div className="flex justify-between text-[#6B645C]">
                  <span>GST (5%) + Platform Fee</span>
                  <span>₹{gstAmount + platformFee}</span>
                </div>
                <div className="pt-1.5 flex justify-between text-base font-bold text-[#1E1B18]">
                  <span>Total Payable</span>
                  <span className="text-[#C84B31]">₹{grandTotal}</span>
                </div>
              </div>
            </section>

            {/* Block 2: PrepSync & Table Settlement */}
            <section className="border border-[#EAE4DA] bg-[#FFFFFF] rounded-[4px] p-5 space-y-4">
              <div>
                <div className="flex items-center gap-2 mb-2.5">
                  <Flame className="h-4 w-4 text-[#C84B31]" />
                  <h2 className="mono-num text-xs font-semibold uppercase tracking-widest">
                    PREPSYNC TIMING
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPickupMode("together")}
                    className={`min-h-[48px] text-left p-3 rounded-[4px] border ${
                      pickupMode === "together"
                        ? "border-[#1E1B18] bg-[#FAF8F4] ring-1 ring-[#1E1B18]"
                        : "border-[#EAE4DA]"
                    }`}
                  >
                    <div className="mono-num text-xs font-semibold text-[#2D5A43]">
                      Pick Up Together (~{maxPrep}m)
                    </div>
                    <div className="text-[11px] text-[#6B645C]">
                      Stagger fast stalls so everything lands hot together.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPickupMode("as_ready")}
                    className={`min-h-[48px] text-left p-3 rounded-[4px] border ${
                      pickupMode === "as_ready"
                        ? "border-[#1E1B18] bg-[#FAF8F4] ring-1 ring-[#1E1B18]"
                        : "border-[#EAE4DA]"
                    }`}
                  >
                    <div className="mono-num text-xs font-semibold text-[#C84B31]">
                      Fire Immediately (As Ready)
                    </div>
                    <div className="text-[11px] text-[#6B645C]">
                      Collect chai/chaat the second each counter finishes.
                    </div>
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-[#EAE4DA]">
                <div className="flex items-center justify-between mb-2">
                  <span className="mono-num inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest">
                    <Users className="h-3.5 w-3.5 text-[#2D5A43]" />
                    Settlement & UPI
                  </span>
                  <span className="mono-num inline-flex items-center gap-1 text-[11px] text-[#2D5A43]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Webhook Ready
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => setSettlementMode("single_host")}
                    className={`min-h-[44px] rounded-[4px] border text-xs font-semibold ${
                      settlementMode === "single_host"
                        ? "border-[#1E1B18] bg-[#1E1B18] text-[#FAF8F4]"
                        : "border-[#EAE4DA] bg-[#FAF8F4]"
                    }`}
                  >
                    Single Host Pay
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettlementMode("split_diner")}
                    className={`min-h-[44px] rounded-[4px] border text-xs font-semibold ${
                      settlementMode === "split_diner"
                        ? "border-[#1E1B18] bg-[#1E1B18] text-[#FAF8F4]"
                        : "border-[#EAE4DA] bg-[#FAF8F4]"
                    }`}
                  >
                    Split by Diner
                  </button>
                </div>

                {settlementMode === "split_diner" && (
                  <div className="mb-3 rounded-[4px] bg-[#FAF8F4] border border-[#EAE4DA] p-2.5 space-y-1">
                    {dinerSplits.map(([name, amt]) => (
                      <div
                        key={name}
                        className="flex justify-between mono-num text-xs"
                      >
                        <span>{name}</span>
                        <span className="font-semibold">
                          ₹{amt + Math.round(amt * 0.075)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="Enter UPI ID (e.g. name@bank)"
                  aria-label="UPI handle"
                  className="min-h-[44px] mono-num w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 text-xs focus:outline-none"
                />
              </div>
            </section>

            {hasClosedStalls && (
              <div className="rounded-[4px] border border-[#C84B31] bg-[#FFFFFF] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs font-semibold text-[#C84B31]">
                  Order blocked:{" "}
                  {closedGroups.map((g) => g.shopName).join(", ")}{" "}
                  {closedGroups.length === 1 ? "is" : "are"} currently CLOSED and not accepting orders.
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

            {error && (
              <div className="rounded-[4px] border border-[#C84B31] bg-[#FFFFFF] p-3.5 text-xs font-semibold text-[#C84B31]">
                {error}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Block 3: Thumb-Zone Fixed Slide-to-Pay Bar */}
      {mounted && items.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-40 border-t border-[#1E1B18] bg-[#FAF8F4]/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-3xl">
            <SlideToPay
              amount={grandTotal}
              stallCount={shopGroups.length}
              disabled={isPending || hasClosedStalls}
              onConfirm={handleConfirmAndPay}
            />
          </div>
        </div>
      )}
    </div>
  );
}
