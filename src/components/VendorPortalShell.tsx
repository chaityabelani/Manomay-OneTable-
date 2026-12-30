"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CheckCircle2,
  ExternalLink,
  Flame,
  LayoutDashboard,
  ScanLine,
  Settings,
  Store,
} from "lucide-react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { useVendorOrders } from "@/hooks/useVendorOrders";
import type { ShopDTO } from "@/types/manomay";

interface VendorPortalShellProps {
  shop: ShopDTO;
  parkName?: string;
  children: React.ReactNode;
}

export function VendorPortalShell({ shop, parkName, children }: VendorPortalShellProps) {
  const pathname = usePathname();
  const basePath = `/portal/${encodeURIComponent(shop.id)}`;
  const { orders } = useVendorOrders(shop.id);

  const activeCount = orders.filter(
    (o) => o.status === "placed" || o.status === "preparing" || o.status === "ready"
  ).length;

  const navItems = [
    {
      href: `${basePath}/dashboard`,
      label: "Dashboard",
      icon: LayoutDashboard,
      active: pathname === `${basePath}/dashboard`,
    },
    {
      href: `${basePath}/orders/active`,
      label: "Active Orders",
      badge: activeCount,
      icon: Flame,
      active: pathname.startsWith(`${basePath}/orders/active`),
    },
    {
      href: `${basePath}/orders/history`,
      label: "Completed Orders",
      icon: CheckCircle2,
      active: pathname.startsWith(`${basePath}/orders/history`),
    },
    {
      href: `${basePath}/analytics`,
      label: "Stall Statistics",
      icon: BarChart3,
      active: pathname.startsWith(`${basePath}/analytics`),
    },
    {
      href: `${basePath}/settings`,
      label: "Profile & Settings",
      icon: Settings,
      active: pathname.startsWith(`${basePath}/settings`),
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1E1B18] pb-8">
      <BroadsheetHeader />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        {/* Isolated Tenant Sidebar on desktop; compact mobile header + horizontal tab rail on < lg */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-3.5 sm:p-4 space-y-3 sm:space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="mono-num text-[10px] font-semibold uppercase tracking-widest text-[#C84B31]">
                  {shop.stallNumber} · PRIVATE PORTAL
                </span>
                <h1 className="mt-0.5 sm:mt-1 font-serif text-lg sm:text-xl font-bold leading-snug truncate">
                  {shop.name}
                </h1>
                <p className="mono-num text-[11px] text-[#6B645C] truncate">
                  {shop.cuisine}
                </p>
              </div>
              <div className="h-9 w-9 rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] flex items-center justify-center shrink-0">
                <Store className="h-4 w-4 text-[#C84B31]" />
              </div>
            </div>

            <div className="flex flex-wrap lg:flex-col gap-x-4 gap-y-1.5 text-[11px] mono-num border-y border-[#EAE4DA] py-2">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[#6B645C]">TENANT</span>
                <span className="font-semibold text-[#1E1B18]">{shop.id}</span>
              </div>
              <div className="flex items-center justify-between gap-1.5 min-w-0">
                <span className="text-[#6B645C]">PARK</span>
                <span className="font-semibold text-[#2D5A43] truncate">
                  {parkName || shop.parkId}
                </span>
              </div>
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[#6B645C]">STATUS</span>
                <span
                  className={`font-semibold ${
                    shop.isOpen ? "text-[#2D5A43]" : "text-[#C84B31]"
                  }`}
                >
                  {shop.isOpen ? "OPEN" : "CLOSED"}
                </span>
              </div>
            </div>

            <nav
              aria-label="Vendor portal navigation"
              className="flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`min-h-[40px] shrink-0 lg:w-full flex items-center justify-between gap-2 rounded-[4px] px-3 py-2 text-xs font-semibold border whitespace-nowrap transition-colors ${
                      item.active
                        ? "border-[#1E1B18] bg-[#1E1B18] text-[#FAF8F4]"
                        : "border-[#EAE4DA] lg:border-transparent bg-[#FAF8F4] text-[#1E1B18] hover:border-[#1E1B18]"
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.badge === "number" && item.badge > 0 && (
                      <span className="mono-num rounded-[4px] px-1.5 py-0.5 text-[10px] font-bold bg-[#C84B31] text-[#FFFFFF]">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="pt-2 sm:pt-3 border-t border-[#EAE4DA] grid grid-cols-2 lg:grid-cols-1 gap-2">
              <Link
                href="/vendor/scan"
                className="min-h-[40px] stamp-btn w-full inline-flex items-center justify-center gap-1.5 bg-[#2D5A43] text-[#FFFFFF] px-2.5 py-2 text-xs font-semibold whitespace-nowrap"
              >
                <ScanLine className="h-3.5 w-3.5 shrink-0" />
                <span>AI Menu Scan</span>
              </Link>
              <Link
                href={`/vendors/${encodeURIComponent(shop.slug || shop.id)}`}
                className="min-h-[40px] w-full inline-flex items-center justify-center gap-1.5 rounded-[4px] border border-[#EAE4DA] bg-[#FAF8F4] px-2.5 py-2 text-xs font-medium text-[#1E1B18] hover:border-[#1E1B18] whitespace-nowrap"
              >
                <span>Public Profile</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </Link>
            </div>
          </div>
        </aside>

        {/* Private Tenant Workspace */}
        <main className="lg:col-span-9 space-y-6">{children}</main>
      </div>
    </div>
  );
}
