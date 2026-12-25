"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, LogOut, ShieldCheck, Store, User } from "lucide-react";
import type { UserRole } from "@/types/manomay";

interface SessionInfo {
  userId: string;
  name: string;
  role: UserRole;
  shopId?: string;
}

const ROLE_CONFIG: Record<
  UserRole,
  {
    label: string;
    placeholderEmail: string;
    defaultDest: string;
    description: string;
    badge: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  customer: {
    label: "Consumer",
    placeholderEmail: "diner@company.com",
    defaultDest: "/menu?table=08",
    description: "Browse food park menus, order across stalls, track live KOTs, and manage your dashboard.",
    badge: "DINER + DASHBOARD",
    icon: User,
  },
  vendor: {
    label: "Vendor",
    placeholderEmail: "stall@company.com",
    defaultDest: "/vendor",
    description: "Manage stall KDS tickets, inventory, bulk CSV uploads, coupons, AI menu scan, and payouts.",
    badge: "MERCHANT PORTAL",
    icon: Store,
  },
  "super-admin": {
    label: "Admin",
    placeholderEmail: "superadmin@manomay.in",
    defaultDest: "/admin",
    description: "Platform governance, vendor KYC verification, moderation, transaction logs, and DB backups.",
    badge: "SUPER-USER + MFA",
    icon: ShieldCheck,
  },
};

interface LoginViewProps {
  initialRole?: UserRole;
}

export function LoginView({ initialRole }: LoginViewProps = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const required = searchParams.get("required") as UserRole | null;
  const denied = searchParams.get("denied");
  const nextPath = searchParams.get("next");
  const authError = searchParams.get("error");

  const [selectedRole, setSelectedRole] = useState<UserRole>(
    initialRole && ROLE_CONFIG[initialRole]
      ? initialRole
      : required && ROLE_CONFIG[required]
        ? required
        : "customer"
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [mfaPin, setMfaPin] = useState("");
  const [selectedVendorShopId, setSelectedVendorShopId] = useState("auto");
  const [vendorOptions, setVendorOptions] = useState<
    Array<{ id: string; stallNumber: string; name: string; cuisine: string }>
  >([]);
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [supabaseAuthActive, setSupabaseAuthActive] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/role")
      .then((r) => r.json())
      .then((d) => {
        setSession(d.session ?? null);
        setSupabaseAuthActive(Boolean(d.supabaseAuthConfigured));
      })
      .catch(() => {});
    fetch("/api/vendors/options")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.shops) setVendorOptions(d.shops);
      })
      .catch(() => {});
  }, []);

  const switchRole = (role: UserRole) => {
    setSelectedRole(role);
    setError(null);
    setEmail("");
    setPassword("");
    setMfaPin("");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: selectedRole,
          email: email.trim(),
          password,
          mfaPin: selectedRole === "super-admin" ? mfaPin.trim() : undefined,
          shopId:
            selectedRole === "vendor" && selectedVendorShopId !== "auto"
              ? selectedVendorShopId
              : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        return;
      }

      const fallbackDest =
        data.redirectTo || ROLE_CONFIG[selectedRole].defaultDest;
      const canHonorNext =
        Boolean(nextPath) &&
        (!required || required === selectedRole) &&
        selectedRole !== "vendor" &&
        (selectedRole !== "super-admin" ||
          nextPath!.startsWith("/admin") ||
          nextPath!.startsWith("/park"));
      const dest = canHonorNext ? nextPath! : fallbackDest;
      window.location.assign(dest);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await fetch("/api/auth/role", { method: "DELETE" });
    setSession(null);
    router.refresh();
  };

  const activeConfig = ROLE_CONFIG[selectedRole];
  const ActiveIcon = activeConfig.icon;

  return (
    <main className="mx-auto max-w-5xl px-4 sm:px-6 py-8 sm:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] overflow-hidden">
        {/* Left 6 Columns */}
        <div className="lg:col-span-6 p-7 sm:p-10 bg-[#FAF8F4] border-b lg:border-b-0 lg:border-r border-[#1E1B18] flex flex-col justify-between">
          <div>
            <div className="mono-num inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest border border-[#1E1B18] bg-[#FFFFFF] px-2.5 py-1 rounded-[4px]">
              <Lock className="h-3.5 w-3.5 text-[#C84B31]" />
              <span>LOGIN-ONLY ACCESS</span>
            </div>

            <h1 className="mt-5 font-serif text-4xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-[#1E1B18]">
              Manomay
            </h1>
            <p className="mt-2 font-serif text-xl text-[#44403C]">
              One Table, Every Kitchen.
            </p>

            <p className="mt-4 text-sm text-[#6B645C] leading-relaxed">
              Sign in with your Consumer, Vendor, or Super-Admin credentials to
              access food-park menus, kitchen dispatch queues, or platform
              governance.
            </p>

            {denied && required && (
              <div className="mt-5 rounded-[4px] border border-[#C84B31] bg-[#FFFFFF] p-3.5 text-xs text-[#C84B31]">
                Signed in as <strong className="mono-num">{denied}</strong>, but{" "}
                <strong className="mono-num">{nextPath}</strong> strictly requires{" "}
                <strong className="mono-num">{required}</strong>. Sign in with the
                matching role on the right.
              </div>
            )}

            {!denied && authError === "unauthorized" && (
              <div className="mt-5 rounded-[4px] border border-[#C84B31] bg-[#FFFFFF] p-3.5 text-xs text-[#C84B31]">
                Unauthorized access blocked. Verify your{" "}
                <strong className="mono-num">Global Owner</strong> or{" "}
                <strong className="mono-num">Food Park Admin</strong> credentials to open{" "}
                <strong className="mono-num">{nextPath || "/admin"}</strong>.
              </div>
            )}

            {!denied && !authError && nextPath && (
              <div className="mt-5 rounded-[4px] border border-[#C98A1C] bg-[#FFFFFF] p-3.5 text-xs text-[#1E1B18]">
                Authentication required to open{" "}
                <strong className="mono-num text-[#C84B31]">{nextPath}</strong>.
              </div>
            )}
          </div>

          {session ? (
            <div className="mt-8 rounded-[4px] border border-[#2D5A43] bg-[#FFFFFF] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="mono-num text-[10px] uppercase text-[#2D5A43] font-semibold">
                    CURRENTLY SIGNED IN · {session.role.toUpperCase()}
                  </div>
                  <div className="font-serif text-lg font-bold">{session.name}</div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="mono-num inline-flex items-center gap-1 rounded-[4px] border border-[#EAE4DA] px-2.5 py-1.5 text-xs text-[#C84B31] hover:border-[#C84B31]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {session.role === "customer" && (
                  <>
                    <Link
                      href="/menu?table=08"
                      className="stamp-btn bg-[#C84B31] text-[#FFFFFF] px-3.5 py-2 text-xs font-semibold"
                    >
                      Open Menu →
                    </Link>
                    <Link
                      href="/dashboard"
                      className="stamp-btn bg-[#1E1B18] text-[#FAF8F4] px-3.5 py-2 text-xs font-semibold"
                    >
                      User Dashboard →
                    </Link>
                  </>
                )}
                {session.role === "vendor" && (
                  <Link
                    href={
                      session.shopId
                        ? `/portal/${encodeURIComponent(session.shopId)}/dashboard`
                        : "/signup/vendor"
                    }
                    className="stamp-btn bg-[#C84B31] text-[#FFFFFF] px-3.5 py-2 text-xs font-semibold"
                  >
                    Enter Vendor Portal →
                  </Link>
                )}
                {session.role === "super-admin" && (
                  <Link
                    href="/admin"
                    className="stamp-btn bg-[#2D5A43] text-[#FFFFFF] px-3.5 py-2 text-xs font-semibold"
                  >
                    Enter Admin Center →
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-8 pt-5 border-t border-[#EAE4DA] text-xs text-[#6B645C] mono-num flex items-center justify-between gap-2">
              <span>PROTECTED BY EDGE JWT · RBAC ISOLATION</span>
              {supabaseAuthActive && (
                <span className="text-[#2D5A43] font-semibold">
                  SUPABASE AUTH LIVE
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right 6 Columns: Clean Credential Form */}
        <div className="lg:col-span-6 p-7 sm:p-10 space-y-6">
          <div>
            <span className="mono-num text-[11px] font-semibold uppercase tracking-widest text-[#6B645C]">
              SELECT ACCOUNT ROLE
            </span>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {(["customer", "vendor", "super-admin"] as UserRole[]).map((role) => {
                const cfg = ROLE_CONFIG[role];
                const active = selectedRole === role;
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => switchRole(role)}
                    className={`min-h-[44px] rounded-[4px] border px-2.5 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? "border-[#1E1B18] bg-[#1E1B18] text-[#FAF8F4]"
                        : "border-[#EAE4DA] bg-[#FAF8F4] text-[#1E1B18] hover:border-[#1E1B18]"
                    }`}
                  >
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-[4px] border border-[#EAE4DA] bg-[#FAF8F4] p-3.5 flex items-start gap-3">
            <ActiveIcon className="h-4 w-4 text-[#C84B31] shrink-0 mt-0.5" />
            <div>
              <div className="mono-num text-[10px] font-semibold uppercase text-[#C84B31]">
                {activeConfig.badge}
              </div>
              <p className="text-xs text-[#6B645C] mt-0.5">
                {activeConfig.description}
              </p>
            </div>
          </div>

          <form key={selectedRole} onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block mono-num text-[11px] uppercase text-[#6B645C] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={activeConfig.placeholderEmail}
                autoComplete={selectedRole === "super-admin" ? "off" : "email"}
                className="min-h-[46px] w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 text-sm focus:outline-none"
              />
            </div>

            <div>
              <label className="block mono-num text-[11px] uppercase text-[#6B645C] mb-1.5">
                Password
              </label>
              <div className="min-h-[46px] flex items-center gap-2 rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3">
                <KeyRound className="h-4 w-4 text-[#6B645C] shrink-0" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password (min 4 characters)"
                  autoComplete={selectedRole === "super-admin" ? "new-password" : "current-password"}
                  className="w-full bg-transparent text-sm focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="text-[#6B645C] hover:text-[#1E1B18] p-1"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {selectedRole === "vendor" && vendorOptions.length > 0 && (
              <div>
                <label className="block mono-num text-[11px] uppercase text-[#6B645C] mb-1.5">
                  Stall / Kitchen Counter
                </label>
                <select
                  value={selectedVendorShopId}
                  onChange={(e) => setSelectedVendorShopId(e.target.value)}
                  className="min-h-[46px] mono-num w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 text-xs font-medium focus:outline-none"
                >
                  <option value="auto">
                    Auto-detect by Email (or Registered Account)
                  </option>
                  {vendorOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.stallNumber} · {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {selectedRole === "super-admin" && (
              <div>
                <label className="block mono-num text-[11px] uppercase text-[#6B645C] mb-1.5">
                  Admin MFA Code
                </label>
                <input
                  type="text"
                  required
                  value={mfaPin}
                  onChange={(e) => setMfaPin(e.target.value)}
                  placeholder="6-digit authenticator code"
                  className="min-h-[44px] mono-num w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 text-xs focus:outline-none"
                />
              </div>
            )}

            {error && (
              <p className="text-xs font-semibold text-[#C84B31]">{error}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[48px] stamp-btn w-full bg-[#C84B31] text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <span>
                {submitting
                  ? "Signing In…"
                  : `Sign In as ${activeConfig.label}`}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {selectedRole !== "super-admin" && (
            <div className="pt-4 border-t border-[#EAE4DA] flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B645C]">
              <span>
                New {activeConfig.label.toLowerCase()}?
              </span>
              <div className="flex items-center gap-3 mono-num font-semibold">
                <Link
                  href={selectedRole === "vendor" ? "/signup/vendor" : "/signup/consumer"}
                  className="text-[#C84B31] hover:underline"
                >
                  Create {activeConfig.label} Account →
                </Link>
                <Link
                  href={selectedRole === "vendor" ? "/login/vendor" : "/login/consumer"}
                  className="text-[#1E1B18] hover:underline"
                >
                  Dedicated Portal
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
