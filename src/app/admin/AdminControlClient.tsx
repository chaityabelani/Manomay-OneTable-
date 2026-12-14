"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Ban,
  CheckCircle2,
  Database,
  Download,
  QrCode,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Store,
  Users,
} from "lucide-react";
import type {
  AuditLogDTO,
  FoodParkDTO,
  OrderDTO,
  PayoutRequestDTO,
  PlatformSettingsDTO,
  ReviewDTO,
  ShopDTO,
  UserProfileDTO,
  VerificationStatus,
} from "@/types/manomay";

interface AdminControlClientProps {
  initialPark: FoodParkDTO;
  initialShops: ShopDTO[];
  initialOrders: OrderDTO[];
  signedTableLinks: Array<{ table: string; sig: string; href: string }>;
}

type AdminTab =
  | "health"
  | "verification"
  | "users"
  | "transactions"
  | "moderation"
  | "system";

export function AdminControlClient({
  initialPark,
  initialShops,
  initialOrders,
  signedTableLinks,
}: AdminControlClientProps) {
  const [tab, setTab] = useState<AdminTab>("health");
  const [shops, setShops] = useState<ShopDTO[]>(initialShops);
  const [users, setUsers] = useState<UserProfileDTO[]>([]);
  const [orders, setOrders] = useState<OrderDTO[]>(initialOrders);
  const [reviews, setReviews] = useState<ReviewDTO[]>([]);
  const [payouts, setPayouts] = useState<PayoutRequestDTO[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDTO[]>([]);
  const [settings, setSettings] = useState<PlatformSettingsDTO>({
    platformFeePct: initialPark.platformFeePct,
    loyaltyPointsPer100Inr: 10,
    maintenanceMode: false,
  });

  const [feeInput, setFeeInput] = useState(String(initialPark.platformFeePct));
  const [loyaltyInput, setLoyaltyInput] = useState("10");
  const [restorePhrase, setRestorePhrase] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const loadAdmin = async () => {
    const res = await fetch("/api/admin");
    if (res.ok) {
      const d = await res.json();
      setShops(d.shops ?? initialShops);
      setUsers(d.users ?? []);
      setOrders(d.orders ?? initialOrders);
      setReviews(d.reviews ?? []);
      setPayouts(d.payouts ?? []);
      setAuditLogs(d.auditLogs ?? []);
      if (d.settings) {
        setSettings(d.settings);
        setFeeInput(String(d.settings.platformFeePct));
        setLoyaltyInput(String(d.settings.loyaltyPointsPer100Inr));
      }
    }
  };

  useEffect(() => {
    loadAdmin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const verifyVendor = async (shopId: string, status: VerificationStatus) => {
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "verify_vendor", shopId, status }),
    });
    if (res.ok) {
      setNotice(`Vendor ${shopId} updated to ${status}.`);
      loadAdmin();
    }
  };

  const toggleBan = async (userId: string, isBanned: boolean) => {
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_ban", userId, isBanned }),
    });
    if (res.ok) {
      setNotice(`User ${userId} ${isBanned ? "banned" : "restored"}.`);
      loadAdmin();
    }
  };

  const moderateReview = async (reviewId: string, decision: "approve" | "hide") => {
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "moderate_review", reviewId, decision }),
    });
    if (res.ok) {
      setNotice(`Review ${reviewId} marked ${decision}.`);
      loadAdmin();
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_settings",
        platformFeePct: Number(feeInput),
        loyaltyPointsPer100Inr: Number(loyaltyInput),
        maintenanceMode: settings.maintenanceMode,
      }),
    });
    if (res.ok) {
      setNotice("Platform settings updated & logged.");
      loadAdmin();
    }
  };

  const handleRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/backup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        confirmPhrase: restorePhrase.trim(),
        snapshotVersion: "manomay-backup-v1",
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setNotice(d.error || "Restore validation failed.");
      return;
    }
    setRestorePhrase("");
    setNotice(d.message);
    loadAdmin();
  };

  const grossGmv = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((sum, o) => sum + o.totalAmount, 0);
  const netCommission = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((sum, o) => sum + o.platformFee, 0);
  const flaggedCount = reviews.filter((r) => r.isFlagged && !r.isHidden).length;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Dense Command Sidebar */}
      <aside className="lg:col-span-3 space-y-4">
        <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4 space-y-4">
          <div>
            <span className="mono-num text-[10px] font-semibold uppercase tracking-widest text-[#2D5A43]">
              SUPER-USER CONTROL CENTER
            </span>
            <h1 className="mt-1 font-serif text-2xl font-bold">Governance</h1>
            <div className="mt-1 mono-num text-[11px] text-[#6B645C]">
              {initialPark.name}
            </div>
          </div>

          <nav className="space-y-1.5">
            {[
              { id: "health", label: "Platform Health", icon: Activity },
              { id: "verification", label: `Vendor Verification (${shops.length})`, icon: Store },
              { id: "users", label: `User Directory (${users.length})`, icon: Users },
              { id: "transactions", label: `Transactions (${orders.length})`, icon: Download },
              { id: "moderation", label: `Moderation (${flaggedCount} flagged)`, icon: ShieldAlert },
              { id: "system", label: "Settings & Backups", icon: Database },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as AdminTab)}
                  className={`w-full flex items-center gap-2.5 rounded-[4px] px-3 py-2.5 text-xs font-semibold border transition-colors ${
                    active
                      ? "border-[#1E1B18] bg-[#1E1B18] text-[#FAF8F4]"
                      : "border-transparent hover:border-[#EAE4DA] hover:bg-[#FAF8F4]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="pt-3 border-t border-[#EAE4DA]">
            <a
              href="/api/vendor/export?shopId=all"
              className="stamp-btn w-full inline-flex items-center justify-center gap-1.5 bg-[#1E1B18] text-[#FAF8F4] py-2 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Site-Wide Metrics (.XLSX)</span>
            </a>
          </div>
        </div>
      </aside>

      {/* Main Governance Workspace */}
      <main className="lg:col-span-9 space-y-6">
        {/* Top System Metrics Strip */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 mono-num">
          <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
            <div className="text-[10px] text-[#6B645C]">PLATFORM GMV</div>
            <div className="text-2xl font-bold mt-1">₹{grossGmv}</div>
          </div>
          <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
            <div className="text-[10px] text-[#6B645C]">PLATFORM FEES</div>
            <div className="text-2xl font-bold text-[#2D5A43] mt-1">
              ₹{netCommission}
            </div>
          </div>
          <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
            <div className="text-[10px] text-[#6B645C]">ACTIVE STALLS</div>
            <div className="text-2xl font-bold mt-1">
              {shops.filter((s) => s.verificationStatus !== "suspended").length}
            </div>
          </div>
          <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
            <div className="text-[10px] text-[#6B645C]">FLAGGED ITEMS</div>
            <div className="text-2xl font-bold text-[#C84B31] mt-1">
              {flaggedCount}
            </div>
          </div>
        </section>

        {notice && (
          <div className="rounded-[4px] border border-[#2D5A43] bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#2D5A43]">
            {notice}
          </div>
        )}

        {/* 1. PLATFORM HEALTH & SIGNED TABLE QR LINKS */}
        {tab === "health" && (
          <div className="space-y-6">
            <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5">
              <div className="flex items-center gap-2 mb-3">
                <ShieldCheck className="h-4 w-4 text-[#2D5A43]" />
                <h2 className="mono-num text-xs font-semibold uppercase tracking-widest">
                  HMAC-SIGNED TABLE QR LINKS
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {signedTableLinks.map((item) => (
                  <div
                    key={item.table}
                    className="rounded-[4px] border border-[#EAE4DA] bg-[#FAF8F4] p-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="mono-num text-sm font-bold">{item.table}</div>
                      <div className="mono-num text-[10px] text-[#6B645C] truncate max-w-[130px]">
                        SIG: {item.sig}
                      </div>
                    </div>
                    <Link
                      href={item.href}
                      className="stamp-btn inline-flex items-center gap-1 bg-[#FFFFFF] px-2.5 py-1.5 text-[11px] font-semibold"
                    >
                      <QrCode className="h-3.5 w-3.5 text-[#2D5A43]" />
                      <span>Open</span>
                    </Link>
                  </div>
                ))}
              </div>
            </section>

            {/* Audit Trail */}
            <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5">
              <h2 className="font-serif text-xl font-bold mb-3">
                Immutable Governance Audit Log
              </h2>
              <div className="space-y-2">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-[4px] border border-[#EAE4DA] bg-[#FAF8F4] p-3 text-xs flex flex-wrap justify-between gap-2"
                  >
                    <div>
                      <span className="mono-num font-bold text-[#C84B31] mr-2">
                        {log.action}
                      </span>
                      <span className="font-medium">{log.details}</span>
                    </div>
                    <span className="mono-num text-[11px] text-[#6B645C]">
                      {log.actorName} ({log.actorRole})
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* 2. VENDOR VERIFICATION QUEUE */}
        {tab === "verification" && (
          <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 space-y-4">
            <h2 className="font-serif text-2xl font-bold">
              Vendor KYC & Verification
            </h2>
            <div className="space-y-3">
              {shops.map((shop) => (
                <div
                  key={shop.id}
                  className="rounded-[4px] border border-[#EAE4DA] bg-[#FAF8F4] p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="mono-num text-[11px] font-semibold text-[#C84B31]">
                      {shop.stallNumber} · COMM {shop.commissionPct}%
                    </div>
                    <div className="font-serif text-lg font-bold">{shop.name}</div>
                    <div className="text-xs text-[#6B645C]">
                      Status:{" "}
                      <strong className="mono-num uppercase text-[#1E1B18]">
                        {shop.verificationStatus || "verified"}
                      </strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(["verified", "pending_review", "suspended"] as VerificationStatus[]).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => verifyVendor(shop.id, st)}
                          className={`mono-num px-3 py-1.5 rounded-[4px] border text-xs font-semibold uppercase ${
                            shop.verificationStatus === st
                              ? "border-[#1E1B18] bg-[#1E1B18] text-[#FAF8F4]"
                              : "border-[#EAE4DA] bg-[#FFFFFF]"
                          }`}
                        >
                          {st.replace("_", " ")}
                        </button>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 3. GLOBAL USER DIRECTORY */}
        {tab === "users" && (
          <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#1E1B18] bg-[#FAF8F4] mono-num text-[10px] uppercase text-[#6B645C]">
                  <th className="p-3">User</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Loyalty Pts</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Governance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE4DA]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="p-3">
                      <div className="font-semibold">{u.name}</div>
                      <div className="text-[#6B645C] mono-num text-[11px]">
                        {u.email}
                      </div>
                    </td>
                    <td className="p-3 mono-num uppercase">{u.role}</td>
                    <td className="p-3 mono-num">{u.loyaltyPoints}</td>
                    <td className="p-3 mono-num">
                      {u.isBanned ? (
                        <span className="text-[#C84B31] font-bold">BANNED</span>
                      ) : (
                        <span className="text-[#2D5A43] font-bold">ACTIVE</span>
                      )}
                    </td>
                    <td className="p-3 text-right">
                      {u.role !== "super-admin" && (
                        <button
                          type="button"
                          onClick={() => toggleBan(u.id, !u.isBanned)}
                          className={`mono-num inline-flex items-center gap-1 rounded-[4px] border px-3 py-1 text-xs font-semibold ${
                            u.isBanned
                              ? "border-[#2D5A43] text-[#2D5A43]"
                              : "border-[#C84B31] text-[#C84B31]"
                          }`}
                        >
                          <Ban className="h-3 w-3" />
                          <span>{u.isBanned ? "Restore" : "Ban User"}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* 4. TRANSACTION LOGS */}
        {tab === "transactions" && (
          <section className="space-y-5">
            <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#1E1B18] bg-[#FAF8F4] mono-num text-[10px] uppercase text-[#6B645C]">
                    <th className="p-3">Receipt / KOT</th>
                    <th className="p-3">Stall</th>
                    <th className="p-3">Subtotal</th>
                    <th className="p-3">Platform Fee</th>
                    <th className="p-3">Payment</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE4DA] mono-num">
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="p-3 font-semibold">
                        {o.receiptCode} · {o.kotCode}
                      </td>
                      <td className="p-3 font-sans">{o.shopName}</td>
                      <td className="p-3">₹{o.subtotal}</td>
                      <td className="p-3">₹{o.platformFee}</td>
                      <td className="p-3 uppercase">{o.paymentStatus}</td>
                      <td className="p-3 uppercase">{o.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {payouts.length > 0 && (
              <div className="border border-[#EAE4DA] bg-[#FFFFFF] rounded-[4px] p-4 space-y-2">
                <h3 className="mono-num text-xs font-semibold uppercase text-[#6B645C]">
                  MERCHANT PAYOUT LOGS
                </h3>
                {payouts.map((p) => (
                  <div
                    key={p.id}
                    className="flex justify-between text-xs mono-num border-b border-[#EAE4DA] pb-1.5 last:border-none"
                  >
                    <span>
                      {p.shopName} ({p.destination})
                    </span>
                    <span className="font-bold">
                      ₹{p.amount} · {p.status.toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* 5. CONTENT MODERATION */}
        {tab === "moderation" && (
          <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 space-y-3">
            <h2 className="font-serif text-2xl font-bold">
              Review & Content Moderation
            </h2>
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-[4px] border border-[#EAE4DA] bg-[#FAF8F4] p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">{rev.productName}</span>
                    <span className="mono-num text-xs text-[#C98A1C]">
                      ★ {rev.rating}/5
                    </span>
                    {rev.isFlagged && (
                      <span className="mono-num text-[10px] bg-[#C84B31] text-[#FFFFFF] px-2 py-0.5 rounded-[4px]">
                        FLAGGED
                      </span>
                    )}
                    {rev.isHidden && (
                      <span className="mono-num text-[10px] bg-[#1E1B18] text-[#FAF8F4] px-2 py-0.5 rounded-[4px]">
                        HIDDEN
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#6B645C]">
                    “{rev.comment}” — {rev.userName}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => moderateReview(rev.id, "approve")}
                    className="mono-num px-3 py-1.5 rounded-[4px] border border-[#2D5A43] text-[#2D5A43] text-xs font-semibold"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => moderateReview(rev.id, "hide")}
                    className="mono-num px-3 py-1.5 rounded-[4px] border border-[#C84B31] text-[#C84B31] text-xs font-semibold"
                  >
                    Hide
                  </button>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* 6. SYSTEM SETTINGS & DATABASE BACKUP / RESTORE */}
        {tab === "system" && (
          <div className="space-y-6">
            <form
              onSubmit={saveSettings}
              className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 space-y-4"
            >
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4 text-[#C84B31]" />
                <h2 className="font-serif text-xl font-bold">System Settings</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block mono-num uppercase text-[#6B645C] mb-1">
                    Platform Fee (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={feeInput}
                    onChange={(e) => setFeeInput(e.target.value)}
                    className="mono-num w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block mono-num uppercase text-[#6B645C] mb-1">
                    Loyalty Pts / ₹100
                  </label>
                  <input
                    type="number"
                    value={loyaltyInput}
                    onChange={(e) => setLoyaltyInput(e.target.value)}
                    className="mono-num w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() =>
                      setSettings((s) => ({
                        ...s,
                        maintenanceMode: !s.maintenanceMode,
                      }))
                    }
                    className={`w-full rounded-[4px] border py-2 text-xs font-semibold mono-num ${
                      settings.maintenanceMode
                        ? "border-[#C84B31] bg-[#C84B31] text-[#FFFFFF]"
                        : "border-[#2D5A43] text-[#2D5A43] bg-[#FAF8F4]"
                    }`}
                  >
                    {settings.maintenanceMode
                      ? "MAINTENANCE MODE: ON"
                      : "MAINTENANCE MODE: OFF"}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                className="stamp-btn inline-flex items-center gap-1.5 bg-[#1E1B18] text-[#FAF8F4] px-5 py-2 text-xs font-semibold"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Save System Config</span>
              </button>
            </form>

            {/* Database Backup & Restore */}
            <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-xl font-bold">
                    Database Backup & Restore
                  </h2>
                  <p className="text-xs text-[#6B645C]">
                    Download a full JSON platform snapshot or trigger a validated
                    point-in-time restore.
                  </p>
                </div>
                <a
                  href="/api/admin/backup"
                  className="stamp-btn inline-flex items-center gap-2 bg-[#2D5A43] text-[#FFFFFF] px-4 py-2 text-xs font-semibold"
                >
                  <Download className="h-4 w-4" />
                  <span>Download Snapshot (.JSON)</span>
                </a>
              </div>

              <form
                onSubmit={handleRestore}
                className="pt-3 border-t border-[#EAE4DA] flex flex-col sm:flex-row gap-2.5"
              >
                <input
                  type="text"
                  value={restorePhrase}
                  onChange={(e) => setRestorePhrase(e.target.value)}
                  placeholder='Type "RESTORE PRODUCTION" to confirm'
                  className="flex-1 mono-num text-xs rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
                />
                <button
                  type="submit"
                  className="stamp-btn bg-[#C84B31] text-[#FFFFFF] px-4 py-2 text-xs font-semibold"
                >
                  Validate & Queue Restore
                </button>
              </form>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
