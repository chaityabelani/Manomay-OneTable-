"use client";

import React, { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock, Flame, ShieldCheck, Users } from "lucide-react";
import { createOrder } from "@/app/actions/order";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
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
    clearCart,
    setLastOrder,
  } = useCartStore();

  const [mounted, setMounted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [upiId, setUpiId] = useState("diner@okicici");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setMounted(true);
  }, []);

  const shopGroups = mounted ? getItemsByShop() : [];
  const subtotal = mounted ? getSubtotal() : 0;
  const gstAmount = Math.round(subtotal * 0.05);
  const platformFee = subtotal > 0 ? Math.max(2, Math.round(subtotal * 0.025)) : 0;
  const grandTotal = subtotal + gstAmount + platformFee;

  const maxPrep = shopGroups.reduce(
    (max, g) => Math.max(max, g.maxPrepMinutes),
    0
  );

  // Per-diner split breakdown
  const dinerSplits = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      const name = item.dinerName || "Host";
      map.set(name, (map.get(name) ?? 0) + item.price * item.quantity);
    }
    return Array.from(map.entries());
  }, [items]);

  const handleConfirmAndPay = () => {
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

      setLastOrder(res.group.id, res.group.receiptCode);
      clearCart();
      router.push(`/confirmation?groupId=${encodeURIComponent(res.group.id)}`);
    });
  };

  return (
    <div className="min-h-screen bg-[#F6F3EC] text-[#1C1917]">
      <BroadsheetHeader />
      <main className="mx-auto max-w-5xl px-4 sm:px-6 py-6 sm:py-8">
        <Link
          href="/cart"
          className="mono-num inline-flex items-center gap-1.5 text-xs font-medium text-[#6B645C] hover:text-[#1C1917] mb-5"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>BACK TO UNIFIED TICKET</span>
        </Link>

        {!mounted || items.length === 0 ? (
          <div className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-8 text-center">
            <p className="font-serif text-xl font-bold">
              No items queued for checkout.
            </p>
            <Link
              href="/menu"
              className="stamp-btn mt-4 inline-block bg-[#C84B31] text-[#FCFBF7] px-5 py-2 text-xs font-semibold"
            >
              RETURN TO MENU
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 7 Cols: PrepSync + Group Settlement + UPI */}
            <div className="lg:col-span-7 space-y-5">
              {/* Blind Spot 01: PrepSync Timing */}
              <section className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-5">
                <div className="flex items-center gap-2 mb-3">
                  <Flame className="h-4 w-4 text-[#C84B31]" />
                  <h2 className="mono-num text-xs font-semibold uppercase tracking-widest">
                    PREPSYNC · KITCHEN FIRING STRATEGY
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPickupMode("together")}
                    className={`text-left p-3.5 rounded-[4px] border transition-colors ${
                      pickupMode === "together"
                        ? "border-[#1C1917] bg-[#F6F3EC] ring-1 ring-[#1C1917]"
                        : "border-[#D6CFC2] bg-[#FCFBF7]"
                    }`}
                  >
                    <div className="mono-num text-xs font-semibold text-[#2D5A43]">
                      PICK UP TOGETHER (PREPSYNC)
                    </div>
                    <p className="mt-1 text-xs text-[#44403C]">
                      Stagger fast stalls so all dishes finish hot around ~{maxPrep}m.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPickupMode("as_ready")}
                    className={`text-left p-3.5 rounded-[4px] border transition-colors ${
                      pickupMode === "as_ready"
                        ? "border-[#1C1917] bg-[#F6F3EC] ring-1 ring-[#1C1917]"
                        : "border-[#D6CFC2] bg-[#FCFBF7]"
                    }`}
                  >
                    <div className="mono-num text-xs font-semibold text-[#C84B31]">
                      FIRE IMMEDIATELY (AS READY)
                    </div>
                    <p className="mt-1 text-xs text-[#44403C]">
                      Every stall fires at once; collect chai/chaat as soon as ready.
                    </p>
                  </button>
                </div>

                {/* Live Stagger Preview */}
                <div className="mt-4 pt-3 ticket-tear space-y-1.5">
                  {shopGroups.map((g) => {
                    const delay =
                      pickupMode === "together"
                        ? Math.max(0, maxPrep - g.maxPrepMinutes)
                        : 0;
                    return (
                      <div
                        key={g.shopId}
                        className="flex items-center justify-between text-xs mono-num"
                      >
                        <span className="text-[#1C1917]">
                          {g.stallNumber} · {g.shopName}
                        </span>
                        <span
                          className={
                            delay > 0 ? "text-[#C98A1C] font-semibold" : "text-[#2D5A43] font-semibold"
                          }
                        >
                          {delay > 0
                            ? `HOLD +${delay}M THEN FIRE (${g.maxPrepMinutes}M)`
                            : `FIRE NOW (${g.maxPrepMinutes}M)`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Blind Spot 02: Shared Table Settlement */}
              <section className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-5">
                <div className="flex items-center gap-2 mb-3">
                  <Users className="h-4 w-4 text-[#2D5A43]" />
                  <h2 className="mono-num text-xs font-semibold uppercase tracking-widest">
                    TABLE SETTLEMENT MODE ({tableNumber})
                  </h2>
                </div>

                <div className="grid grid-cols-2 gap-3 mb-3">
                  <button
                    type="button"
                    onClick={() => setSettlementMode("single_host")}
                    className={`p-3 rounded-[4px] border text-left ${
                      settlementMode === "single_host"
                        ? "border-[#1C1917] bg-[#F6F3EC] ring-1 ring-[#1C1917]"
                        : "border-[#D6CFC2]"
                    }`}
                  >
                    <div className="mono-num text-xs font-semibold">SINGLE HOST PAY</div>
                    <div className="text-[11px] text-[#6B645C] mt-0.5">
                      One unified UPI payment
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettlementMode("split_diner")}
                    className={`p-3 rounded-[4px] border text-left ${
                      settlementMode === "split_diner"
                        ? "border-[#1C1917] bg-[#F6F3EC] ring-1 ring-[#1C1917]"
                        : "border-[#D6CFC2]"
                    }`}
                  >
                    <div className="mono-num text-xs font-semibold">SPLIT BY DINER</div>
                    <div className="text-[11px] text-[#6B645C] mt-0.5">
                      Per-person share ledger
                    </div>
                  </button>
                </div>

                {settlementMode === "split_diner" && (
                  <div className="border-t border-[#D6CFC2] pt-3 space-y-1">
                    {dinerSplits.map(([name, amt]) => (
                      <div
                        key={name}
                        className="flex items-center justify-between mono-num text-xs"
                      >
                        <span>{name}</span>
                        <span className="font-semibold">
                          ₹{amt} (+₹{Math.round(amt * 0.075)} taxes/fee)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* UPI / Razorpay Route Payment */}
              <section className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="mono-num text-xs font-semibold uppercase tracking-widest">
                    UPI / RAZORPAY ROUTE SPLIT PAYOUT
                  </span>
                  <span className="mono-num inline-flex items-center gap-1 text-[11px] text-[#2D5A43]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    WEBHOOK READY
                  </span>
                </div>

                <label className="block text-xs text-[#6B645C] mono-num uppercase mb-1.5">
                  UPI VPA / Test Handle
                </label>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  className="mono-num w-full rounded-[4px] border border-[#1C1917] bg-[#F6F3EC] px-3 py-2 text-sm focus:outline-none"
                />

                {error && (
                  <p className="mt-3 text-xs font-medium text-[#C84B31]">{error}</p>
                )}

                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleConfirmAndPay}
                  className="stamp-btn mt-4 w-full bg-[#C84B31] text-[#FCFBF7] py-3 text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {isPending
                      ? "DISPATCHING ATOMIC KOTs…"
                      : `PAY ₹${grandTotal} & DISPATCH ${shopGroups.length} KOTs`}
                  </span>
                </button>
              </section>
            </div>

            {/* Right 5 Cols: OrderGroup Summary Slip */}
            <aside className="lg:col-span-5">
              <div className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-5 sticky top-6">
                <div className="flex items-center justify-between border-b border-[#1C1917] pb-3">
                  <span className="mono-num text-xs font-semibold uppercase tracking-widest">
                    PARENT ORDERGROUP PREVIEW
                  </span>
                  <span className="mono-num text-xs font-semibold bg-[#1C1917] text-[#FCFBF7] px-2 py-0.5 rounded-[4px]">
                    {tableNumber}
                  </span>
                </div>

                <div className="divide-y divide-dashed divide-[#9C9488]">
                  {shopGroups.map((g) => (
                    <div key={g.shopId} className="py-3.5">
                      <div className="flex items-center justify-between text-[11px] mono-num text-[#6B645C]">
                        <span>
                          {g.stallNumber} · {g.shopName}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {g.maxPrepMinutes}M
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
                            <span className="mono-num font-medium">
                              ₹{item.price * item.quantity}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                <div className="border-t border-[#1C1917] pt-3 space-y-1.5 text-xs mono-num">
                  <div className="flex justify-between">
                    <span className="text-[#6B645C]">Food Subtotal</span>
                    <span>₹{subtotal}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6B645C]">GST (5%)</span>
                    <span>₹{gstAmount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6B645C]">Platform Fee (2.5%)</span>
                    <span>₹{platformFee}</span>
                  </div>
                  <div className="border-t border-[#D6CFC2] pt-2 flex justify-between text-base font-bold text-[#C84B31]">
                    <span>GRAND TOTAL</span>
                    <span>₹{grandTotal}</span>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
