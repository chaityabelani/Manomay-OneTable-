"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, ShoppingBag, UtensilsCrossed } from "lucide-react";
import { useCartStore } from "@/store/useCartStore";

interface ThumbDockProps {
  onSearchClick?: () => void;
}

/**
 * Natural thumb-zone bottom command dock for effortless one-handed operation.
 * All targets meet >= 48px minimum touch height with explicit text labels.
 */
export function ThumbDock({ onSearchClick }: ThumbDockProps) {
  const pathname = usePathname();
  const parkId = useCartStore((s) => s.parkId);
  const tableNumber = useCartStore((s) => s.tableNumber);
  const totalItems = useCartStore((s) => s.getTotalItems());
  const subtotal = useCartStore((s) => s.getSubtotal());

  const [mounted, setMounted] = useState(false);
  const [plopKey, setPlopKey] = useState(0);
  const prevCount = useRef(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (totalItems > prevCount.current) {
      setPlopKey((k) => k + 1);
    }
    prevCount.current = totalItems;
  }, [totalItems, mounted]);

  const cleanTable = (tableNumber || "TBL-08").replace("TBL-", "");
  const isMenu = pathname.startsWith("/menu") || pathname.startsWith("/shop");
  const isLive = pathname.startsWith("/confirmation");
  const isCart = pathname.startsWith("/cart") || pathname.startsWith("/checkout");

  return (
    <nav
      aria-label="Primary one-handed navigation"
      className="fixed bottom-0 inset-x-0 z-40 border-t border-[#1C1917] bg-[#FAF8F4]/95 px-2.5 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:px-6"
    >
      <div className="mx-auto max-w-2xl flex items-center justify-between gap-1.5 sm:gap-2">
        {/* Browse */}
        <Link
          href={`/menu?table=${encodeURIComponent(cleanTable)}${
            parkId ? `&park=${encodeURIComponent(parkId)}` : ""
          }`}
          className={`min-h-[48px] flex-1 rounded-[4px] border px-2 sm:px-3 flex items-center justify-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-colors ${
            isMenu
              ? "border-[#1C1917] bg-[#1C1917] text-[#FAF8F4]"
              : "border-[#EAE4DA] bg-[#FFFFFF] text-[#1E1B18] hover:border-[#1C1917]"
          }`}
        >
          <UtensilsCrossed className="h-4 w-4 shrink-0" />
          <span>Browse</span>
        </Link>

        {/* Live KOT */}
        <Link
          href={`/confirmation?table=${encodeURIComponent(
            tableNumber || "TBL-08"
          )}${parkId ? `&park=${encodeURIComponent(parkId)}` : ""}`}
          className={`min-h-[48px] flex-1 rounded-[4px] border px-2 sm:px-3 flex items-center justify-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-colors ${
            isLive
              ? "border-[#2D5A43] bg-[#2D5A43] text-[#FAF8F4]"
              : "border-[#EAE4DA] bg-[#FFFFFF] text-[#1E1B18] hover:border-[#1C1917]"
          }`}
        >
          <span className="relative flex h-2 w-2 shrink-0">
            <span
              className={`inline-flex h-2 w-2 rounded-full ${
                isLive ? "bg-[#FAF8F4]" : "bg-[#C84B31] anim-simmer-pulse"
              }`}
            />
          </span>
          <span>Live KOT</span>
        </Link>

        {/* Optional quick search trigger when on Menu */}
        {onSearchClick && (
          <button
            type="button"
            onClick={onSearchClick}
            className="min-h-[48px] min-w-[44px] sm:min-w-[48px] rounded-[4px] border border-[#EAE4DA] bg-[#FFFFFF] px-2.5 sm:px-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#1E1B18] hover:border-[#1C1917] shrink-0"
            aria-label="Open dish search"
          >
            <Flame className="h-4 w-4 text-[#C84B31]" />
            <span className="hidden sm:inline">Craving</span>
          </button>
        )}

        {/* Tray Pill with Drop & Plop micro-interaction */}
        <Link
          key={plopKey}
          href={totalItems > 0 && isCart ? "/checkout" : "/cart"}
          className={`min-h-[48px] flex-[1.2] sm:flex-[1.3] stamp-btn px-2.5 sm:px-3.5 flex items-center justify-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold whitespace-nowrap ${
            plopKey > 0 ? "anim-tray-plop" : ""
          } ${
            totalItems > 0
              ? "bg-[#C84B31] text-[#FFFFFF]"
              : "bg-[#FFFFFF] text-[#1E1B18]"
          }`}
        >
          <ShoppingBag className="h-4 w-4 shrink-0" />
          <span className="mono-num">
            {mounted && totalItems > 0 ? (
              <>
                Tray ({totalItems})
                <span className="hidden min-[380px]:inline"> · ₹{subtotal}</span>
              </>
            ) : (
              "Tray (0)"
            )}
          </span>
        </Link>
      </div>
    </nav>
  );
}
