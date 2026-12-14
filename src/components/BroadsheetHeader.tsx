"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck, ShoppingBag } from "lucide-react";
import { useCartStore } from "@/store/useCartStore";

export function BroadsheetHeader() {
  const pathname = usePathname();
  const tableNumber = useCartStore((s) => s.tableNumber);
  const sessionVerified = useCartStore((s) => s.sessionVerified);
  const totalItems = useCartStore((s) => s.getTotalItems());
  const subtotal = useCartStore((s) => s.getSubtotal());
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const navLinks = [
    { href: `/menu?table=${encodeURIComponent(tableNumber.replace("TBL-", ""))}`, label: "Menu", match: "/menu" },
    { href: "/vendor", label: "Vendor KDS", match: "/vendor" },
    { href: "/park/park-indiranagar-01/board", label: "TV Board", match: "/board" },
    { href: "/admin", label: "Park Admin", match: "/admin" },
  ];

  return (
    <header className="border-b border-[#1C1917] bg-[#F6F3EC]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Top edition bar */}
        <div className="flex items-center justify-between border-b border-[#D6CFC2] py-1.5 text-[11px] mono-num uppercase tracking-wider text-[#6B645C]">
          <span>MANOMAY DIGITAL FOOD COURT · INDIRANAGAR</span>
          <span className="hidden sm:inline">UNIFIED CART → SPLIT KITCHEN DISPATCH</span>
        </div>

        {/* Main nav row */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="flex items-center gap-4">
            <Link href="/" className="group flex items-baseline gap-2.5">
              <span className="font-serif text-2xl font-bold tracking-tight text-[#1C1917]">
                Manomay
              </span>
              <span className="mono-num hidden md:inline text-[11px] uppercase tracking-widest text-[#6B645C]">
                One Table, Every Kitchen
              </span>
            </Link>

            {mounted && (
              <span
                className={`mono-num inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 text-xs font-medium ${
                  sessionVerified
                    ? "border-[#2D5A43] bg-[#FCFBF7] text-[#2D5A43]"
                    : "border-[#1C1917] bg-[#FCFBF7] text-[#1C1917]"
                }`}
              >
                {sessionVerified && <ShieldCheck className="h-3.5 w-3.5" />}
                {tableNumber}
              </span>
            )}
          </div>

          <nav className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {navLinks.map((link) => {
              const active = pathname.includes(link.match);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`rounded-[4px] px-2.5 py-1.5 text-xs font-medium transition-colors border ${
                    active
                      ? "border-[#1C1917] bg-[#1C1917] text-[#FCFBF7]"
                      : "border-transparent text-[#1C1917] hover:border-[#D6CFC2] hover:bg-[#FCFBF7]"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}

            <Link
              href="/cart"
              className="stamp-btn ml-1 inline-flex items-center gap-2 bg-[#C84B31] px-3 py-1.5 text-xs font-medium text-[#FCFBF7]"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span className="mono-num">
                {mounted ? `${totalItems} · ₹${subtotal}` : "TICKET"}
              </span>
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}
