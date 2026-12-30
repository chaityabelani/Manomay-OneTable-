"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  Store,
  User,
  Utensils,
} from "lucide-react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { syncLiveLedgerUser } from "@/lib/live-sync";
import { useCartStore } from "@/store/useCartStore";

interface PortalAuthCardProps {
  role: "customer" | "vendor";
  mode: "login" | "signup";
}

export function PortalAuthCard({ role, mode }: PortalAuthCardProps) {
  const router = useRouter();
  const isVendor = role === "vendor";
  const isSignup = mode === "signup";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [stallName, setStallName] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [selectedParkId, setSelectedParkId] = useState("");
  const [parkOptions, setParkOptions] = useState<
    Array<{ id: string; name: string; city: string; address: string }>
  >([]);
  const [submitting, setSubmitting] = useState(false);
  const [supabaseAuthActive, setSupabaseAuthActive] = useState(false);
  const [nextPath, setNextPath] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [scannedTable, setScannedTable] = useState<string | null>(null);
  const [scannedParkId, setScannedParkId] = useState<string | null>(null);
  const [scannedParkName, setScannedParkName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const nextParam = params.get("next");
    const directTable = params.get("table");
    const directPark = params.get("park");
    const authErrorParam = params.get("error");
    const deniedRoleParam = params.get("denied");

    if (authErrorParam === "unauthorized") {
      if (isVendor) {
        setAuthNotice(
          deniedRoleParam
            ? `Signed in as "${deniedRoleParam}". Sign in with the Vendor account assigned to this stall.`
            : "Cross-stall or unauthenticated access blocked. Sign in with the Vendor account that owns this stall."
        );
      } else {
        setAuthNotice(
          deniedRoleParam
            ? `Signed in as "${deniedRoleParam}". Sign in with a Diner account to view customer pages.`
            : "Diner login is required before accessing menus, stall pages, or live KOTs."
        );
      }
    }

    let detectedParkId: string | null = directPark;
    if (directTable) {
      setScannedTable(directTable.toUpperCase());
    }
    if (nextParam && nextParam.startsWith("/")) {
      setNextPath(nextParam);
      try {
        const parsed = new URL(nextParam, window.location.origin);
        const tbl = parsed.searchParams.get("table");
        const prk = parsed.searchParams.get("park");
        if (tbl) setScannedTable(tbl.toUpperCase());
        if (prk) detectedParkId = prk;
      } catch {
        // Ignore malformed next URL
      }
    }
    if (detectedParkId) {
      setScannedParkId(detectedParkId);
    }

    fetch("/api/auth/role", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.supabaseAuthConfigured) setSupabaseAuthActive(true);
      })
      .catch(() => {});

    if (isVendor && !isSignup) return;
    fetch("/api/vendors/options", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.parks)) {
          setParkOptions(d.parks);
          if (d.parks[0]?.id) {
            setSelectedParkId((prev) => prev || d.parks[0].id);
          }
          if (detectedParkId) {
            const matched = (d.parks as Array<{ id: string; name: string }>).find(
              (p) => p.id === detectedParkId
            );
            if (matched) setScannedParkName(matched.name);
          }
        }
      })
      .catch(() => {});
  }, [isVendor, isSignup]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const endpoint = isSignup ? "/api/auth/register" : "/api/auth/role";
      const payload = isSignup
        ? {
            role,
            name: name.trim(),
            email: email.trim(),
            password,
            phone: phone.trim() || undefined,
            stallName: isVendor ? stallName.trim() : undefined,
            cuisine: isVendor ? cuisine.trim() : undefined,
            parkId: isVendor
              ? selectedParkId || undefined
              : scannedParkId || undefined,
          }
        : {
            role,
            email: email.trim(),
            password,
          };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        return;
      }

      const fallbackDest = isVendor ? "/vendor" : "/menu?table=08";
      const safeCustomerNext =
        !isVendor &&
        nextPath &&
        nextPath.startsWith("/") &&
        !nextPath.startsWith("//") &&
        !nextPath.startsWith("/admin") &&
        !nextPath.startsWith("/portal") &&
        !nextPath.startsWith("/vendor")
          ? nextPath
          : null;
      const safeVendorNext =
        isVendor &&
        typeof data.shopId === "string" &&
        nextPath &&
        (nextPath.startsWith(`/portal/${data.shopId}/`) ||
          nextPath.startsWith(`/portal/${encodeURIComponent(data.shopId)}/`) ||
          nextPath === "/vendor/scan")
          ? nextPath
          : null;
      const safeNext = safeCustomerNext || safeVendorNext;

      if (!isVendor) {
        const uid = typeof data.userId === "string" ? data.userId : null;
        useCartStore.getState().bindUserSession(uid);
        syncLiveLedgerUser(uid);
        if (scannedParkId || scannedTable) {
          useCartStore.getState().setTableContext({
            parkId: scannedParkId || undefined,
            tableNumber: scannedTable || "TBL-08",
          });
        }
      }

      window.location.assign(safeNext || data.redirectTo || fallbackDest);
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setSubmitting(false);
    }
  };

  const title = isVendor
    ? isSignup
      ? "Register Vendor Stall"
      : "Vendor Portal Login"
    : isSignup
      ? "Create Diner Account"
      : "Consumer Portal Login";

  const subtitle = isVendor
    ? isSignup
      ? "Launch your kitchen counter, publish dish photos, and receive live KOT tickets."
      : "Access your Kitchen Display System (KDS), dish uploads, coupons, and settlements."
    : isSignup
      ? "Order from every food-park stall in one shared table checkout."
      : "Sign in to browse dishes, track live ready-for-pickup tickets, and manage your wishlist.";

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1E1B18]">
      <BroadsheetHeader />
      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-4 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] overflow-hidden">
          {/* Left Context Panel */}
          <div className="lg:col-span-5 p-5 sm:p-7 bg-[#FAF8F4] border-b lg:border-b-0 lg:border-r border-[#1E1B18] flex flex-col justify-between">
            <div>
              <div className="mono-num inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest border border-[#1E1B18] bg-[#FFFFFF] px-2.5 py-1 rounded-[4px]">
                {isVendor ? (
                  <Store className="h-3.5 w-3.5 text-[#C84B31]" />
                ) : (
                  <User className="h-3.5 w-3.5 text-[#2D5A43]" />
                )}
                <span>{isVendor ? "VENDOR PORTAL" : "CONSUMER PORTAL"}</span>
              </div>

              <h1 className="mt-4 sm:mt-5 font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
                {title}
              </h1>
              <p className="mt-3 text-sm text-[#6B645C] leading-relaxed">
                {subtitle}
              </p>
              {authNotice && (
                <div className="mt-4 rounded-[4px] border border-[#C84B31] bg-[#FFFFFF] px-3 py-2 text-xs text-[#C84B31] font-medium">
                  {authNotice}
                </div>
              )}
              {!isVendor && (scannedTable || scannedParkName || scannedParkId) && (
                <div className="mt-4 rounded-[4px] border border-[#2D5A43] bg-[#FFFFFF] px-3 py-2 text-xs text-[#2D5A43] font-semibold mono-num">
                  TABLE QR DETECTED
                  {scannedParkName ? ` · ${scannedParkName}` : ""}
                  {scannedTable ? ` · ${scannedTable}` : ""} — Sign in to open table menu
                </div>
              )}
              {supabaseAuthActive && (
                <div className="mt-4 inline-flex items-center gap-1.5 rounded-[4px] border border-[#2D5A43] bg-[#FFFFFF] px-2.5 py-1 mono-num text-[10px] font-semibold text-[#2D5A43]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#2D5A43]" />
                  <span>SUPABASE AUTH CONNECTED</span>
                </div>
              )}
            </div>

            {isVendor ? (
              <div className="mt-8 pt-5 border-t border-[#EAE4DA] space-y-2 text-xs">
                <div className="mono-num text-[10px] uppercase tracking-wider text-[#6B645C]">
                  PORTAL LINKS
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/login"
                    className="rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-3 py-1.5 font-medium hover:bg-[#1E1B18] hover:text-[#FAF8F4] transition-colors"
                  >
                    Vendor &amp; Admin Login →
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mt-8 pt-5 border-t border-[#EAE4DA] text-xs text-[#6B645C] mono-num">
                QR TABLE ACCESS · DINER ACCOUNT ISOLATED
              </div>
            )}
          </div>

          {/* Right Form Panel */}
          <div className="lg:col-span-7 p-5 sm:p-9">
            <form onSubmit={handleSubmit} className="space-y-4">
              {isSignup && (
                <div>
                  <label className="block mono-num text-[11px] uppercase text-[#6B645C] mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={isVendor ? "Rajesh Sharma" : "Aarav Mehta"}
                    className="min-h-[44px] w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 text-sm focus:outline-none"
                  />
                </div>
              )}

              {isSignup && isVendor && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block mono-num text-[11px] uppercase text-[#6B645C] mb-1">
                        Stall / Kitchen Name
                      </label>
                      <div className="min-h-[44px] flex items-center gap-2 rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3">
                        <Utensils className="h-4 w-4 text-[#C84B31] shrink-0" />
                        <input
                          type="text"
                          required
                          minLength={2}
                          value={stallName}
                          onChange={(e) => setStallName(e.target.value)}
                          placeholder="Spice Route Kitchen"
                          className="w-full bg-transparent text-sm focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block mono-num text-[11px] uppercase text-[#6B645C] mb-1">
                        Cuisine Type
                      </label>
                      <input
                        type="text"
                        value={cuisine}
                        onChange={(e) => setCuisine(e.target.value)}
                        placeholder="North Indian · Street Food"
                        className="min-h-[44px] w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 text-sm focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block mono-num text-[11px] uppercase text-[#6B645C] mb-1">
                      Assigned Food Park
                    </label>
                    <div className="min-h-[44px] flex items-center gap-2 rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3">
                      <MapPin className="h-4 w-4 text-[#2D5A43] shrink-0" />
                      <select
                        required
                        value={selectedParkId}
                        onChange={(e) => setSelectedParkId(e.target.value)}
                        className="w-full bg-transparent mono-num text-xs font-medium focus:outline-none py-2"
                      >
                        {parkOptions.length === 0 ? (
                          <option value="park-indiranagar-01">
                            Manomay Food Park · Indiranagar
                          </option>
                        ) : (
                          parkOptions.map((park) => (
                            <option key={park.id} value={park.id}>
                              {park.name} · {park.city}
                            </option>
                          ))
                        )}
                      </select>
                    </div>
                    <p className="mt-1 mono-num text-[10px] text-[#6B645C]">
                      Binds your stall and dishes to this specific Food Park menu.
                    </p>
                  </div>
                </>
              )}

              <div>
                <label className="block mono-num text-[11px] uppercase text-[#6B645C] mb-1">
                  Email Address
                </label>
                <div className="min-h-[44px] flex items-center gap-2 rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3">
                  <Mail className="h-4 w-4 text-[#6B645C] shrink-0" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={isVendor ? "kitchen@stall.in" : "diner@email.com"}
                    autoComplete="email"
                    className="w-full bg-transparent text-sm focus:outline-none"
                  />
                </div>
              </div>

              {isSignup && !isVendor && (
                <div>
                  <label className="block mono-num text-[11px] uppercase text-[#6B645C] mb-1">
                    Phone Number (Optional)
                  </label>
                  <div className="min-h-[44px] flex items-center gap-2 rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3">
                    <Phone className="h-4 w-4 text-[#6B645C] shrink-0" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full bg-transparent text-sm focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {isVendor && !isSignup && (
                <p className="mono-num text-[11px] text-[#6B645C] bg-[#FAF8F4] border border-[#EAE4DA] rounded-[4px] px-3 py-2">
                  Sign in with your registered vendor email and password — your stall and Food Park open automatically.
                </p>
              )}

              <div>
                <label className="block mono-num text-[11px] uppercase text-[#6B645C] mb-1">
                  Password
                </label>
                <div className="min-h-[44px] flex items-center gap-2 rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3">
                  <KeyRound className="h-4 w-4 text-[#6B645C] shrink-0" />
                  <input
                    type="password"
                    required
                    minLength={isSignup ? 6 : 4}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      isSignup
                        ? "Create password (min 6 chars)"
                        : "Enter password"
                    }
                    autoComplete={isSignup ? "new-password" : "current-password"}
                    className="w-full bg-transparent text-sm focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-[4px] border border-[#C84B31] bg-[#FAF8F4] px-3 py-2 text-xs font-medium text-[#C84B31]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className={`min-h-[48px] stamp-btn w-full text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 ${
                  isVendor ? "bg-[#C84B31]" : "bg-[#2D5A43]"
                }`}
              >
                <span>
                  {submitting
                    ? "Authenticating..."
                    : isSignup
                      ? isVendor
                        ? "Create Vendor Account"
                        : "Create Consumer Account"
                      : isVendor
                        ? "Sign In to Vendor Portal"
                        : "Sign In to Marketplace"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-[#EAE4DA] flex items-center justify-between text-xs text-[#6B645C]">
              <span>
                {isSignup
                  ? "Already have an account?"
                  : "New to Manomay?"}
              </span>
              <Link
                href={
                  `${
                    isSignup
                      ? `/login/${isVendor ? "vendor" : "consumer"}`
                      : `/signup/${isVendor ? "vendor" : "consumer"}`
                  }${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`
                }
                className="mono-num font-semibold text-[#1E1B18] underline hover:text-[#C84B31]"
              >
                {isSignup ? "Sign In Instead →" : "Create Account →"}
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
