"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, ShieldCheck, Store } from "lucide-react";
import type { UserRole } from "@/types/manomay";

type PortalLoginRole = "vendor" | "super-admin";

const ROLE_CONFIG: Record<
  PortalLoginRole,
  {
    label: string;
    placeholderEmail: string;
    defaultDest: string;
    description: string;
    badge: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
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
  initialRole?: PortalLoginRole;
}

export function LoginView({ initialRole }: LoginViewProps = {}) {
  const searchParams = useSearchParams();
  const required = searchParams.get("required") as UserRole | null;
  const denied = searchParams.get("denied");
  const nextPath = searchParams.get("next");
  const authError = searchParams.get("error");

  const [selectedRole, setSelectedRole] = useState<PortalLoginRole>(
    initialRole && ROLE_CONFIG[initialRole]
      ? initialRole
      : required && (required === "vendor" || required === "super-admin")
        ? required
        : "vendor"
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [mfaPin, setMfaPin] = useState("");
  const [supabaseAuthActive, setSupabaseAuthActive] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/role", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setSupabaseAuthActive(Boolean(d.supabaseAuthConfigured));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const switchRole = (role: PortalLoginRole) => {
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
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        return;
      }

      const fallbackDest =
        data.redirectTo || ROLE_CONFIG[selectedRole].defaultDest;
      const vendorMatchesOwnPortal =
        selectedRole === "vendor" &&
        typeof data.shopId === "string" &&
        Boolean(nextPath) &&
        (nextPath!.startsWith(`/portal/${data.shopId}/`) ||
          nextPath!.startsWith(`/portal/${encodeURIComponent(data.shopId)}/`) ||
          nextPath === "/vendor/scan");
      const canHonorNext =
        Boolean(nextPath) &&
        nextPath!.startsWith("/") &&
        !nextPath!.startsWith("//") &&
        (!required || required === selectedRole) &&
        ((selectedRole === "vendor" && vendorMatchesOwnPortal) ||
          (selectedRole === "super-admin" && nextPath!.startsWith("/admin")));
      const dest = canHonorNext ? nextPath! : fallbackDest;
      window.location.assign(dest);
    } finally {
      setSubmitting(false);
    }
  };

  const activeConfig = ROLE_CONFIG[selectedRole];
  const ActiveIcon = activeConfig.icon;

  return (
    <main className="mx-auto max-w-5xl px-4 sm:px-6 py-4 sm:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] overflow-hidden">
        {/* Left 6 Columns */}
        <div className="lg:col-span-6 p-5 sm:p-10 bg-[#FAF8F4] border-b lg:border-b-0 lg:border-r border-[#1E1B18] flex flex-col justify-between">
          <div>
            <div className="mono-num inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest border border-[#1E1B18] bg-[#FFFFFF] px-2.5 py-1 rounded-[4px]">
              <Lock className="h-3.5 w-3.5 text-[#C84B31]" />
              <span>LOGIN-ONLY ACCESS</span>
            </div>

            <h1 className="mt-4 sm:mt-5 font-serif text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-[#1E1B18]">
              Manomay
            </h1>
            <p className="mt-1.5 sm:mt-2 font-serif text-lg sm:text-xl text-[#44403C]">
              One Table, Every Kitchen.
            </p>

            <p className="mt-3 sm:mt-4 text-sm text-[#6B645C] leading-relaxed">
              Sign in with your Vendor or Admin credentials to manage kitchen
              dispatch queues, stall menus, or food-park governance.
            </p>

            <div className="mt-5 rounded-[4px] border border-[#EAE4DA] bg-[#FFFFFF] p-3.5 text-xs text-[#6B645C]">
              <strong className="mono-num text-[10px] uppercase tracking-wider text-[#2D5A43] block mb-1">
                DINER / USER ACCESS
              </strong>
              Customers sign in separately by scanning the Food Park table QR
              code placed on their table.
            </div>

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
                {selectedRole === "vendor" ? (
                  <>
                    Unauthorized or cross-stall access blocked. Sign in with the{" "}
                    <strong className="mono-num">Vendor account</strong> owning{" "}
                    <strong className="mono-num">{nextPath || "this stall"}</strong>.
                  </>
                ) : (
                  <>
                    Unauthorized access blocked. Verify your{" "}
                    <strong className="mono-num">Global Owner</strong> or{" "}
                    <strong className="mono-num">Food Park Admin</strong> credentials to open{" "}
                    <strong className="mono-num">{nextPath || "/admin"}</strong>.
                  </>
                )}
              </div>
            )}

            {!denied && !authError && nextPath && (
              <div className="mt-5 rounded-[4px] border border-[#C98A1C] bg-[#FFFFFF] p-3.5 text-xs text-[#1E1B18]">
                Authentication required to open{" "}
                <strong className="mono-num text-[#C84B31]">{nextPath}</strong>.
              </div>
            )}
          </div>

          <div className="mt-6 sm:mt-8 pt-4 sm:pt-5 border-t border-[#EAE4DA] text-[11px] sm:text-xs text-[#6B645C] mono-num flex flex-wrap items-center justify-between gap-2">
            <span>PROTECTED BY EDGE JWT · RBAC ISOLATION</span>
            {supabaseAuthActive && (
              <span className="text-[#2D5A43] font-semibold">
                SUPABASE AUTH LIVE
              </span>
            )}
          </div>
        </div>

        {/* Right 6 Columns: Clean Credential Form */}
        <div className="lg:col-span-6 p-5 sm:p-10 space-y-5 sm:space-y-6">
          <div>
            <span className="mono-num text-[11px] font-semibold uppercase tracking-widest text-[#6B645C]">
              SELECT PORTAL ROLE
            </span>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {(["vendor", "super-admin"] as PortalLoginRole[]).map((role) => {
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
                  autoComplete="current-password"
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

            {selectedRole === "vendor" && (
              <p className="mono-num text-[11px] text-[#6B645C] bg-[#FAF8F4] border border-[#EAE4DA] rounded-[4px] px-3 py-2">
                Sign in with your registered vendor email and password — your stall and Food Park load automatically.
              </p>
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
                  placeholder="Authenticator MFA code"
                  className="min-h-[44px] mono-num w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 text-xs focus:outline-none"
                />
              </div>
            )}

            {error && (
              <div className="rounded-[4px] border border-[#C84B31] bg-[#FAF8F4] px-3 py-2 text-xs font-medium text-[#C84B31]">
                {error}
              </div>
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
              <span>New Vendor?</span>
              <div className="flex items-center gap-3 mono-num font-semibold">
                <Link
                  href="/signup/vendor"
                  className="text-[#C84B31] hover:underline"
                >
                  Create Vendor Account →
                </Link>
                <Link
                  href="/login/vendor"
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
