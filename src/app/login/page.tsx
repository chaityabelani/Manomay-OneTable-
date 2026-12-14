"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, LogOut, ShieldCheck, Store, User } from "lucide-react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import type { UserRole } from "@/types/manomay";

interface SessionInfo {
  userId: string;
  name: string;
  role: UserRole;
  shopId?: string;
}

function LoginGateContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const required = searchParams.get("required") as UserRole | null;
  const denied = searchParams.get("denied");
  const nextPath = searchParams.get("next");

  const [session, setSession] = useState<SessionInfo | null>(null);
  const [mfaCode, setMfaCode] = useState("4091");
  const [busyRole, setBusyRole] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/role")
      .then((r) => r.json())
      .then((d) => setSession(d.session ?? null))
      .catch(() => {});
  }, []);

  const handleSignIn = async (role: UserRole, defaultDest: string) => {
    setBusyRole(role);
    try {
      const res = await fetch("/api/auth/role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          shopId: role === "vendor" ? "stall-03" : undefined,
        }),
      });
      if (res.ok) {
        const dest =
          nextPath && (!required || required === role) ? nextPath : defaultDest;
        router.push(dest);
        router.refresh();
      }
    } finally {
      setBusyRole(null);
    }
  };

  const handleSignOut = async () => {
    await fetch("/api/auth/role", { method: "DELETE" });
    setSession(null);
    router.refresh();
  };

  const cards = [
    {
      role: "customer" as UserRole,
      title: "Consumer Dashboard",
      dest: "/dashboard",
      icon: User,
      badge: "ROLE: CUSTOMER",
      accent: "bg-[#1E1B18] text-[#FAF8F4]",
      desc: "Profile management, real-time order tracking, order cancellation, wishlist, loyalty points, and verified product reviews.",
    },
    {
      role: "vendor" as UserRole,
      title: "Vendor Merchant Portal",
      dest: "/vendor",
      icon: Store,
      badge: "ROLE: VENDOR",
      accent: "bg-[#C84B31] text-[#FFFFFF]",
      desc: "Inventory CRUD, CSV bulk upload, sales analytics charts, coupon management, KDS fulfillment, and ledger withdrawals.",
    },
    {
      role: "super-admin" as UserRole,
      title: "Admin Control Center",
      dest: "/admin",
      icon: ShieldCheck,
      badge: "ROLE: SUPER-ADMIN · MFA",
      accent: "bg-[#2D5A43] text-[#FFFFFF]",
      desc: "Vendor KYC verification, user/vendor directory, transaction logs, content moderation, system settings, and DB backups.",
    },
  ];

  return (
    <main className="mx-auto max-w-4xl px-4 sm:px-6 py-10 space-y-6">
      <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EAE4DA] pb-5">
          <div>
            <div className="mono-num inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#C84B31]">
              <Lock className="h-3.5 w-3.5" />
              <span>STRICT RBAC PORTAL ISOLATION</span>
            </div>
            <h1 className="mt-2 font-serif text-3xl font-bold text-[#1E1B18]">
              Role Access Gate
            </h1>
            <p className="mt-1 text-xs text-[#6B645C]">
              Consumer, Vendor, and Super-Admin routes are strictly isolated via
              Edge JWT middleware and API ownership checks.
            </p>
          </div>

          {session && (
            <div className="flex items-center gap-2 rounded-[4px] border border-[#EAE4DA] bg-[#FAF8F4] px-3 py-2">
              <div className="text-right">
                <div className="text-xs font-semibold">{session.name}</div>
                <div className="mono-num text-[10px] uppercase text-[#2D5A43]">
                  Active: {session.role}
                </div>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="p-1.5 text-[#6B645C] hover:text-[#C84B31]"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {denied && required && (
          <div className="mt-4 rounded-[4px] border border-[#C84B31] bg-[#FAF8F4] p-3.5 text-xs text-[#C84B31] font-medium">
            Access Restricted: Signed in as <strong className="mono-num">{denied}</strong>,
            but <strong className="mono-num">{nextPath}</strong> strictly requires{" "}
            <strong className="mono-num">{required}</strong>. Select the matching
            role below to switch sessions.
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          {cards.map((card) => {
            const Icon = card.icon;
            const isRequired = required === card.role;
            return (
              <div
                key={card.role}
                className={`rounded-[4px] border p-5 flex flex-col justify-between ${
                  isRequired
                    ? "border-[#C84B31] ring-1 ring-[#C84B31] bg-[#FAF8F4]"
                    : "border-[#EAE4DA] bg-[#FFFFFF]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="mono-num text-[10px] font-semibold uppercase tracking-wider text-[#6B645C]">
                      {card.badge}
                    </span>
                    <Icon className="h-4 w-4 text-[#1E1B18]" />
                  </div>
                  <h2 className="mt-2 font-serif text-xl font-bold text-[#1E1B18]">
                    {card.title}
                  </h2>
                  <p className="mt-2 text-xs text-[#6B645C] leading-relaxed">
                    {card.desc}
                  </p>

                  {card.role === "super-admin" && (
                    <div className="mt-3">
                      <label className="block mono-num text-[10px] uppercase text-[#6B645C] mb-1">
                        MFA Verification Pin (Demo)
                      </label>
                      <input
                        type="text"
                        value={mfaCode}
                        onChange={(e) => setMfaCode(e.target.value)}
                        className="mono-num w-full rounded-[4px] border border-[#EAE4DA] bg-[#FAF8F4] px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={busyRole !== null}
                  onClick={() => handleSignIn(card.role, card.dest)}
                  className={`mt-5 min-h-[44px] stamp-btn w-full text-xs font-semibold ${card.accent}`}
                >
                  {busyRole === card.role ? "Signing In…" : `Enter ${card.title}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1E1B18]">
      <BroadsheetHeader />
      <Suspense
        fallback={
          <div className="mx-auto max-w-4xl px-6 py-12 mono-num text-xs">
            LOADING ACCESS GATE…
          </div>
        }
      >
        <LoginGateContent />
      </Suspense>
    </div>
  );
}
