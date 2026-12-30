"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock, LogOut, Menu, ShieldCheck, ShoppingBag, X } from "lucide-react";
import { syncLiveLedgerUser } from "@/lib/live-sync";
import { useCartStore } from "@/store/useCartStore";
import type { UserRole } from "@/types/manomay";

const headerRoleCache = new Map<
  string,
  {
    role: UserRole | null;
    name: string | null;
    shopId: string | null;
    parkId: string;
    tvBoardEnabled: boolean;
    ts: number;
  }
>();

export function BroadsheetHeader() {
  const pathname = usePathname();
  const cartParkId = useCartStore((s) => s.parkId);
  const tableNumber = useCartStore((s) => s.tableNumber);
  const sessionVerified = useCartStore((s) => s.sessionVerified);
  const totalItems = useCartStore((s) => s.getTotalItems());
  const subtotal = useCartStore((s) => s.getSubtotal());

  const [mounted, setMounted] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [role, setRole] = useState<UserRole | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [shopId, setShopId] = useState<string | null>(null);
  const [parkId, setParkId] = useState<string>("park-indiranagar-01");
  const [tvBoardEnabled, setTvBoardEnabled] = useState<boolean>(true);

  const scope =
    pathname.startsWith("/portal/") || pathname.startsWith("/vendor")
      ? "vendor"
      : pathname.startsWith("/admin")
        ? "admin"
        : pathname.startsWith("/menu") ||
            pathname.startsWith("/dashboard") ||
            pathname.startsWith("/cart") ||
            pathname.startsWith("/checkout") ||
            pathname.startsWith("/confirmation")
          ? "customer"
          : "";

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    setMounted(true);
    const onTvToggle = (ev: Event) => {
      headerRoleCache.clear();
      const detail = (ev as CustomEvent<{ enabled?: boolean; parkId?: string }>).detail;
      if (typeof detail?.enabled === "boolean") {
        setTvBoardEnabled(detail.enabled);
      }
      if (detail?.parkId) {
        setParkId(detail.parkId);
      }
    };
    window.addEventListener("manomay:tv-board-updated", onTvToggle);
    return () => window.removeEventListener("manomay:tv-board-updated", onTvToggle);
  }, []);

  useEffect(() => {
    const cacheKey = `${scope || "default"}:${cartParkId}`;
    const cached = headerRoleCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < 15_000) {
      setRole(cached.role);
      setUserName(cached.name);
      setShopId(cached.shopId);
      setParkId(cached.parkId);
      setTvBoardEnabled(cached.tvBoardEnabled);
      return;
    }

    const params = new URLSearchParams();
    if (scope) params.set("scope", scope);
    if (cartParkId) params.set("parkId", cartParkId);
    const url = `/api/auth/role?${params.toString()}`;
    fetch(url, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const nextRole: UserRole | null = d.session?.role ?? null;
        const nextName: string | null = d.session?.name ?? null;
        const nextShopId: string | null = d.session?.shopId ?? null;
        const nextUserId: string | null = d.session?.userId ?? null;
        const nextParkId: string =
          d.session?.assignedParkId ||
          cartParkId ||
          d.session?.parkId ||
          "park-indiranagar-01";
        const nextTvEnabled: boolean = d.tvBoardEnabled !== false;
        if (nextRole === "customer" && nextUserId) {
          useCartStore.getState().bindUserSession(nextUserId);
          syncLiveLedgerUser(nextUserId);
        } else if (scope === "customer" && !nextRole) {
          useCartStore.getState().bindUserSession(null);
          syncLiveLedgerUser(null);
        }
        headerRoleCache.set(cacheKey, {
          role: nextRole,
          name: nextName,
          shopId: nextShopId,
          parkId: nextParkId,
          tvBoardEnabled: nextTvEnabled,
          ts: Date.now(),
        });
        setRole(nextRole);
        setUserName(nextName);
        setShopId(nextShopId);
        setParkId(nextParkId);
        setTvBoardEnabled(nextTvEnabled);
      })
      .catch(() => {});
  }, [scope, cartParkId]);

  const handleSignOut = async () => {
    const signedOutRole = role;
    headerRoleCache.clear();
    const deleteUrl = scope
      ? `/api/auth/role?scope=${scope}`
      : "/api/auth/role?scope=all";
    await fetch(deleteUrl, { method: "DELETE" });
    if (signedOutRole === "customer" || scope === "customer" || !scope) {
      useCartStore.getState().bindUserSession(null);
      syncLiveLedgerUser(null);
    }
    setRole(null);
    setUserName(null);
    setShopId(null);
    window.location.assign(
      signedOutRole === "customer" ? "/login/consumer" : "/login"
    );
  };

  const isAuthScreen = pathname === "/" || pathname === "/login";
  const isAuthenticated = Boolean(role);

  const navLinks =
    role === "customer"
      ? [
          { href: "/home", label: "Home", match: "/home" },
          {
            href: `/menu?table=${encodeURIComponent(tableNumber.replace("TBL-", ""))}`,
            label: "Menu",
            match: "/menu",
          },
          { href: "/dashboard", label: "Dashboard", match: "/dashboard" },
          ...(tvBoardEnabled
            ? [
                {
                  href: `/park/${encodeURIComponent(parkId)}/board`,
                  label: "TV Board",
                  match: "/board",
                },
              ]
            : []),
        ]
        : role === "vendor"
          ? [
              {
                href: shopId
                  ? `/portal/${encodeURIComponent(shopId)}/dashboard`
                  : "/signup/vendor",
                label: "Vendor Portal",
                match: "/portal",
              },
            ]
          : [];

  return (
    <header className="border-b border-[#EAE4DA] bg-[#FAF8F4]">
      <div className="mx-auto max-w-7xl px-3.5 sm:px-6">
        <div className="flex items-center justify-between py-2.5 sm:py-3 gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              aria-label="Manomay — scroll to top"
              className="group flex items-baseline gap-2.5 text-left bg-transparent border-0 p-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E1B18] rounded-[4px]"
            >
              <span className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#1E1B18]">
                Manomay
              </span>
              <span className="mono-num hidden lg:inline text-[11px] uppercase tracking-widest text-[#6B645C]">
                One Table, Every Kitchen
              </span>
            </button>

            {mounted && isAuthenticated && role === "customer" && (
              <span
                className={`mono-num shrink-0 inline-flex items-center gap-1 rounded-[4px] border px-1.5 sm:px-2 py-0.5 text-[11px] sm:text-xs font-medium ${
                  sessionVerified
                    ? "border-[#2D5A43] bg-[#FFFFFF] text-[#2D5A43]"
                    : "border-[#1E1B18] bg-[#FFFFFF] text-[#1E1B18]"
                }`}
              >
                {sessionVerified && <ShieldCheck className="h-3 w-3 sm:h-3.5 sm:w-3.5" />}
                {tableNumber}
              </span>
            )}
          </div>

          {!isAuthenticated || isAuthScreen && !isAuthenticated ? (
            <div className="mono-num inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B645C] border border-[#EAE4DA] bg-[#FFFFFF] px-2.5 py-1 rounded-[4px]">
              <Lock className="h-3 w-3 text-[#C84B31]" />
              <span>Login Required</span>
            </div>
          ) : (
            <>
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

                {role === "customer" && (
                  <Link
                    href="/cart"
                    className="stamp-btn ml-1 inline-flex items-center gap-2 bg-[#C84B31] px-3 py-1.5 text-xs font-medium text-[#FFFFFF]"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span className="mono-num">
                      {mounted ? `${totalItems} · ₹${subtotal}` : "TICKET"}
                    </span>
                  </Link>
                )}

                <span className="ml-2 mono-num text-[11px] text-[#6B645C]">
                  {userName} ({role})
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Sign out"
                  className="rounded-[4px] border border-[#EAE4DA] bg-[#FFFFFF] p-1.5 text-[#6B645C] hover:text-[#C84B31]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </nav>

              <div className="flex md:hidden items-center gap-1.5 shrink-0">
                {role === "customer" && (
                  <Link
                    href="/cart"
                    aria-label="Open tray cart"
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-[4px] border border-[#1E1B18] bg-[#C84B31] text-[#FFFFFF] px-2.5 py-1 text-[11px] font-semibold"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span className="mono-num">{mounted ? totalItems : 0}</span>
                  </Link>
                )}
                {role === "vendor" && shopId && (
                  <Link
                    href={`/portal/${encodeURIComponent(shopId)}/dashboard`}
                    className="min-h-[38px] inline-flex items-center mono-num text-[11px] font-medium text-[#1E1B18] border border-[#EAE4DA] bg-[#FFFFFF] px-2.5 py-1 rounded-[4px]"
                  >
                    Portal
                  </Link>
                )}
                {role === "super-admin" && !pathname.startsWith("/admin") && (
                  <Link
                    href="/admin"
                    className="min-h-[38px] inline-flex items-center mono-num text-[11px] font-medium text-[#1E1B18] border border-[#EAE4DA] bg-[#FFFFFF] px-2.5 py-1 rounded-[4px]"
                  >
                    Admin
                  </Link>
                )}
                {navLinks.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen((v) => !v)}
                    aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                    aria-expanded={mobileMenuOpen}
                    className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] text-[#1E1B18]"
                  >
                    {mobileMenuOpen ? (
                      <X className="h-4 w-4" />
                    ) : (
                      <Menu className="h-4 w-4" />
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="min-h-[38px] inline-flex items-center mono-num text-[11px] font-medium text-[#C84B31] border border-[#EAE4DA] bg-[#FFFFFF] px-2.5 py-1 rounded-[4px]"
                  >
                    Sign Out
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {mounted && isAuthenticated && mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-[#EAE4DA] py-3 space-y-2 anim-sizzle-in"
          >
            <div className="grid grid-cols-2 gap-2">
              {navLinks.map((link) => {
                const active = pathname.includes(link.match);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`min-h-[42px] rounded-[4px] px-3 py-2 text-xs font-semibold border flex items-center justify-between transition-colors ${
                      active
                        ? "border-[#1E1B18] bg-[#1E1B18] text-[#FAF8F4]"
                        : "border-[#EAE4DA] bg-[#FFFFFF] text-[#1E1B18]"
                    }`}
                  >
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </div>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EAE4DA]">
              <span className="mono-num text-[11px] text-[#6B645C] truncate">
                {userName} ({role})
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="min-h-[38px] mono-num inline-flex items-center gap-1.5 rounded-[4px] border border-[#C84B31] bg-[#FFFFFF] px-3 py-1 text-[11px] font-semibold text-[#C84B31]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
