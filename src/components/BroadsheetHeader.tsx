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
    { href: "/dashboard", label: "Dashboard", match: "/dashboard" },
    { href: "/vendor", label: "Vendor Portal", match: "/vendor" },
    { href: "/park/park-indiranagar-01/board", label: "TV Board", match: "/board" },
    { href: "/admin", label: "Admin", match: "/admin" },
    { href: "/login", label: "Roles", match: "/login" },
  ];

  return (
    <header className="border-b border-[#EAE4DA] bg-[#FAF8F4]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Quiet observational header bar */}
        <div className="flex items-center justify-between py-3 gap-3">
          <div className="flex items-center gap-3">
            <Link href="/" className="group flex items-baseline gap-2.5">
              <span className="font-serif text-2xl font-bold tracking-tight text-[#1E1B18]">
                Manomay
              </span>
              <span className="mono-num hidden lg:inline text-[11px] uppercase tracking-widest text-[#6B645C]">
                One Table, Every Kitchen
              </span>
            </Link>

            {mounted && (
              <span
                className={`mono-num inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 text-xs font-medium ${
                  sessionVerified
                    ? "border-[#2D5A43] bg-[#FFFFFF] text-[#2D5A43]"
                    : "border-[#1E1B18] bg-[#FFFFFF] text-[#1E1B18]"
                }`}
              >
                {sessionVerified && <ShieldCheck className="h-3.5 w-3.5" />}
                {tableNumber}
              </span>
            )}
          </div>

          {/* Desktop-only nav links; mobile navigation lives in the bottom ThumbDock */}
          <nav className="hidden md:flex items-center gap-2">
            {navLinks.map((link) => {
              const active = pathname.includes(link.match);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`rounded-[4px] px-2.5 py-1.5 text-xs font-medium transition-colors border ${
                    active
                      ? "border-[#1E1B18] bg-[#1E1B18] text-[#FAF8F4]"
                      : "border-transparent text-[#1E1B18] hover:border-[#EAE4DA] hover:bg-[#FFFFFF]"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}

            <Link
              href="/cart"
              className="stamp-btn ml-1 inline-flex items-center gap-2 bg-[#C84B31] px-3 py-1.5 text-xs font-medium text-[#FFFFFF]"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span className="mono-num">
                {mounted ? `${totalItems} · ₹${subtotal}` : "TICKET"}
              </span>
            </Link>
          </nav>

          {/* Compact Mobile Role Gate Switcher */}
          <div className="flex md:hidden items-center gap-2">
            <Link
              href="/dashboard"
              className="mono-num text-[11px] font-medium text-[#1E1B18] border border-[#EAE4DA] bg-[#FFFFFF] px-2.5 py-1 rounded-[4px]"
            >
              Account
            </Link>
            <Link
              href="/login"
              className="mono-num text-[11px] font-medium text-[#6B645C] border border-[#EAE4DA] bg-[#FFFFFF] px-2.5 py-1 rounded-[4px]"
            >
              Roles
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
