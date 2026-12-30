"use client";

import React, { useMemo, useState } from "react";
import {
  Activity,
  Ban,
  BarChart3,
  Building2,
  CheckCircle2,
  Crown,
  Database,
  Download,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Store,
  Trash2,
  Tv,
  Upload,
  UserPlus,
  Users,
} from "lucide-react";
import { TableQrCodeCard } from "@/components/TableQrCodeCard";
import type {
  AuditLogDTO,
  FoodParkDTO,
  OrderDTO,
  PayoutRequestDTO,
  PlatformSettingsDTO,
  ProductDTO,
  PublicParkAdminDTO,
  ReviewDTO,
  ShopDTO,
  UserProfileDTO,
  VerificationStatus,
} from "@/types/manomay";

interface AdminControlClientProps {
  isOwner?: boolean;
  initialPark: FoodParkDTO;
  initialParks?: FoodParkDTO[];
  initialParkAdmins?: PublicParkAdminDTO[];
  initialShops: ShopDTO[];
  initialProducts?: ProductDTO[];
  initialUsers?: UserProfileDTO[];
  initialOrders: OrderDTO[];
  initialReviews?: ReviewDTO[];
  initialPayouts?: PayoutRequestDTO[];
  initialSettings?: PlatformSettingsDTO;
  initialAuditLogs?: AuditLogDTO[];
  signedTableLinks: Array<{ table: string; sig: string; href: string }>;
}

type AdminTab =
  | "health"
  | "parks"
  | "tables"
  | "analytics"
  | "verification"
  | "users"
  | "transactions"
  | "moderation"
  | "system";

export function AdminControlClient({
  isOwner = false,
  initialPark,
  initialParks,
  initialParkAdmins = [],
  initialShops,
  initialProducts = [],
  initialUsers = [],
  initialOrders,
  initialReviews = [],
  initialPayouts = [],
  initialSettings,
  initialAuditLogs = [],
  signedTableLinks,
}: AdminControlClientProps) {
  const [tab, setTab] = useState<AdminTab>("health");
  const [activePark, setActivePark] = useState<FoodParkDTO>(initialPark);
  const [parks, setParks] = useState<FoodParkDTO[]>(
    initialParks && initialParks.length > 0 ? initialParks : [initialPark]
  );
  const [parkAdmins, setParkAdmins] = useState<PublicParkAdminDTO[]>(initialParkAdmins);
  const [shops, setShops] = useState<ShopDTO[]>(initialShops);
  const [products, setProducts] = useState<ProductDTO[]>(initialProducts);
  const [users, setUsers] = useState<UserProfileDTO[]>(initialUsers);
  const [orders, setOrders] = useState<OrderDTO[]>(initialOrders);
  const [reviews, setReviews] = useState<ReviewDTO[]>(initialReviews);
  const [payouts, setPayouts] = useState<PayoutRequestDTO[]>(initialPayouts);
  const [auditLogs, setAuditLogs] = useState<AuditLogDTO[]>(initialAuditLogs);
  const [tableLinks, setTableLinks] = useState(signedTableLinks);
  const [newTableInput, setNewTableInput] = useState("");

  // Owner-only Food Park creation & editing forms
  const [newParkName, setNewParkName] = useState("");
  const [newParkCity, setNewParkCity] = useState("");
  const [newParkAddress, setNewParkAddress] = useState("");
  const [newParkGst, setNewParkGst] = useState("");
  const [parkEdits, setParkEdits] = useState<
    Record<string, { name: string; city: string; address: string }>
  >(() =>
    Object.fromEntries(
      (initialParks && initialParks.length > 0 ? initialParks : [initialPark]).map(
        (p) => [p.id, { name: p.name, city: p.city, address: p.address }]
      )
    )
  );

  // Owner-only Food Park Admin creation form
  const [paName, setPaName] = useState("");
  const [paEmail, setPaEmail] = useState("");
  const [paPassword, setPaPassword] = useState("");
  const [paMfaCode, setPaMfaCode] = useState("");
  const [paParkId, setPaParkId] = useState(initialPark.id);
  const [settings, setSettings] = useState<PlatformSettingsDTO>(
    initialSettings ?? {
      platformFeePct: initialPark.platformFeePct,
      loyaltyPointsPer100Inr: 10,
      maintenanceMode: false,
    }
  );

  const [feeInput, setFeeInput] = useState(
    String(initialSettings?.platformFeePct ?? initialPark.platformFeePct)
  );
  const [loyaltyInput, setLoyaltyInput] = useState(
    String(initialSettings?.loyaltyPointsPer100Inr ?? 10)
  );
  const [restorePhrase, setRestorePhrase] = useState("");
  const [restoreFileName, setRestoreFileName] = useState<string | null>(null);
  const [restorePayload, setRestorePayload] = useState<Record<string, unknown> | null>(
    null
  );
  const [refreshing, setRefreshing] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const handleAddTables = async (opts: {
    tableInput?: string;
    batchCount?: number;
  }) => {
    setErrorNotice(null);
    setBusyAction(true);
    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_table",
          parkId: activePark.id,
          tableInput: opts.tableInput,
          batchCount: opts.batchCount,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorNotice(d.error || "Failed to add table.");
        return;
      }
      if (Array.isArray(d.signedTableLinks)) {
        setTableLinks(d.signedTableLinks);
      }
      setNewTableInput("");
      setNotice(`Table list & Direct QR codes updated for ${activePark.name}.`);
    } finally {
      setBusyAction(false);
    }
  };

  const handleRemoveTable = async (tableCode: string) => {
    setErrorNotice(null);
    setBusyAction(true);
    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "remove_table",
          parkId: activePark.id,
          tableCode,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorNotice(d.error || "Failed to remove table.");
        return;
      }
      if (Array.isArray(d.signedTableLinks)) {
        setTableLinks(d.signedTableLinks);
      }
      setNotice(`Removed ${tableCode} from ${activePark.name}.`);
    } finally {
      setBusyAction(false);
    }
  };

  const handleCreatePark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    setErrorNotice(null);
    setBusyAction(true);
    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_park",
          name: newParkName.trim(),
          city: newParkCity.trim(),
          address: newParkAddress.trim(),
          gstNumber: newParkGst.trim() || undefined,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorNotice(d.error || "Failed to create Food Park.");
        return;
      }
      if (Array.isArray(d.parks)) {
        setParks(d.parks);
        setParkEdits((prev) => {
          const next = { ...prev };
          for (const p of d.parks as FoodParkDTO[]) {
            if (!next[p.id]) {
              next[p.id] = { name: p.name, city: p.city, address: p.address };
            }
          }
          return next;
        });
      }
      if (d.park) {
        setPaParkId(d.park.id);
      }
      setNewParkName("");
      setNewParkCity("");
      setNewParkAddress("");
      setNewParkGst("");
      setNotice(`Created Food Park "${d.park?.name}".`);
    } finally {
      setBusyAction(false);
    }
  };

  const handleUpdatePark = async (parkId: string) => {
    if (!isOwner) return;
    const draft = parkEdits[parkId];
    if (!draft?.name.trim()) return;
    setErrorNotice(null);
    setBusyAction(true);
    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_park",
          parkId,
          name: draft.name.trim(),
          city: draft.city.trim(),
          address: draft.address.trim(),
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorNotice(d.error || "Failed to update Food Park.");
        return;
      }
      if (Array.isArray(d.parks)) setParks(d.parks);
      if (Array.isArray(d.parkAdmins)) setParkAdmins(d.parkAdmins);
      if (d.park && d.park.id === activePark.id) {
        setActivePark(d.park);
      }
      setNotice(`Updated Food Park "${d.park?.name}".`);
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeletePark = async (parkId: string) => {
    if (!isOwner) return;
    setErrorNotice(null);
    setBusyAction(true);
    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_park", parkId }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorNotice(d.error || "Failed to delete Food Park.");
        return;
      }
      if (Array.isArray(d.parks)) {
        setParks(d.parks);
        if (activePark.id === parkId && d.parks[0]) {
          await loadAdmin(d.parks[0].id);
        }
      }
      if (Array.isArray(d.parkAdmins)) setParkAdmins(d.parkAdmins);
      setNotice("Food Park deleted and assigned park admins disabled.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleCreateParkAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    setErrorNotice(null);
    setBusyAction(true);
    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_park_admin",
          name: paName.trim(),
          email: paEmail.trim(),
          password: paPassword,
          mfaCode: paMfaCode.trim(),
          parkId: paParkId,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorNotice(d.error || "Failed to create Food Park Admin.");
        return;
      }
      if (Array.isArray(d.parkAdmins)) setParkAdmins(d.parkAdmins);
      setPaName("");
      setPaEmail("");
      setPaPassword("");
      setPaMfaCode("");
      setNotice(`Created Park Admin ${d.admin?.email} for ${d.admin?.parkName}.`);
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleTvBoard = async (enabled: boolean) => {
    setErrorNotice(null);
    setBusyAction(true);
    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_tv_board",
          parkId: activePark.id,
          enabled,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorNotice(d.error || "Failed to update TV Board status.");
        return;
      }
      if (d.park) setActivePark(d.park);
      if (Array.isArray(d.parks)) setParks(d.parks);
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("manomay:tv-board-updated", {
            detail: { enabled, parkId: activePark.id },
          })
        );
      }
      setNotice(
        enabled
          ? `TV Token Board connected for ${activePark.name}.`
          : `TV Token Board disabled for ${activePark.name}.`
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleParkAdmin = async (adminId: string, active: boolean) => {
    if (!isOwner) return;
    setErrorNotice(null);
    setBusyAction(true);
    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_park_admin", adminId, active }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorNotice(d.error || "Failed to update Park Admin status.");
        return;
      }
      if (Array.isArray(d.parkAdmins)) setParkAdmins(d.parkAdmins);
      setNotice(`Park Admin ${active ? "activated" : "disabled"}.`);
    } finally {
      setBusyAction(false);
    }
  };

  const loadAdmin = async (parkIdOverride?: string) => {
    const targetParkId = parkIdOverride ?? activePark.id;
    setRefreshing(true);
    try {
      const res = await fetch(
        `/api/admin?parkId=${encodeURIComponent(targetParkId)}`,
        { cache: "no-store" }
      );
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorNotice(d.error || "Failed to refresh Admin data.");
        return;
      }
      if (d.park) setActivePark(d.park);
      if (Array.isArray(d.parks)) {
        setParks(d.parks);
        setParkEdits((prev) => {
          const next = { ...prev };
          for (const p of d.parks as FoodParkDTO[]) {
            next[p.id] = { name: p.name, city: p.city, address: p.address };
          }
          return next;
        });
      }
      if (Array.isArray(d.parkAdmins)) setParkAdmins(d.parkAdmins);
      setShops(d.shops ?? initialShops);
      setProducts(d.products ?? initialProducts);
      setUsers(d.users ?? []);
      setOrders(d.orders ?? initialOrders);
      setReviews(d.reviews ?? []);
      setPayouts(d.payouts ?? []);
      setAuditLogs(d.auditLogs ?? []);
      if (Array.isArray(d.signedTableLinks)) {
        setTableLinks(d.signedTableLinks);
      }
      if (d.settings) {
        setSettings(d.settings);
        setFeeInput(String(d.settings.platformFeePct));
        setLoyaltyInput(String(d.settings.loyaltyPointsPer100Inr));
      }
    } catch {
      setErrorNotice("Network error while refreshing Admin Center.");
    } finally {
      setRefreshing(false);
    }
  };

  const verifyVendor = async (shopId: string, status: VerificationStatus) => {
    setErrorNotice(null);
    setBusyAction(true);
    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify_vendor", shopId, status }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorNotice(d.error || "Failed to update vendor verification status.");
        return;
      }
      setNotice(`Vendor ${shopId} updated to ${status}.`);
      setShops((prev) =>
        prev.map((s) =>
          s.id === shopId
            ? { ...s, verificationStatus: status, isOpen: status === "verified" }
            : s
        )
      );
    } finally {
      setBusyAction(false);
    }
  };

  const assignVendorPark = async (shopId: string, nextParkId: string) => {
    setErrorNotice(null);
    setBusyAction(true);
    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "assign_vendor_park",
          shopId,
          parkId: nextParkId,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorNotice(d.error || "Failed to assign vendor to Food Park.");
        return;
      }
      setNotice(
        `${d.shop?.name || shopId} moved to ${d.park?.name || nextParkId} along with its dishes.`
      );
      await loadAdmin(park.id);
    } finally {
      setBusyAction(false);
    }
  };

  const toggleBan = async (userId: string, isBanned: boolean) => {
    setErrorNotice(null);
    setBusyAction(true);
    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_ban", userId, isBanned }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorNotice(d.error || "Failed to update user ban status.");
        return;
      }
      setNotice(`User ${userId} ${isBanned ? "banned" : "restored"}.`);
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, isBanned } : u))
      );
    } finally {
      setBusyAction(false);
    }
  };

  const moderateReview = async (reviewId: string, decision: "approve" | "hide") => {
    setErrorNotice(null);
    setBusyAction(true);
    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "moderate_review", reviewId, decision }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorNotice(d.error || "Failed to update review moderation.");
        return;
      }
      setNotice(`Review ${reviewId} marked ${decision}.`);
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? { ...r, isHidden: decision === "hide", isFlagged: false }
            : r
        )
      );
    } finally {
      setBusyAction(false);
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorNotice(null);
    setBusyAction(true);
    try {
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
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorNotice(d.error || "Failed to save system settings.");
        return;
      }
      if (d.settings) {
        setSettings(d.settings);
      }
      setNotice("Platform settings updated & logged.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleSnapshotFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) {
      setRestoreFileName(null);
      setRestorePayload(null);
      return;
    }
    try {
      const parsed = JSON.parse(await file.text()) as Record<string, unknown>;
      setRestoreFileName(file.name);
      setRestorePayload(parsed);
      setErrorNotice(null);
    } catch {
      setErrorNotice("Selected file is not valid JSON.");
      setRestoreFileName(null);
      setRestorePayload(null);
    }
  };

  const handleRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorNotice(null);
    setBusyAction(true);
    try {
      const res = await fetch("/api/admin/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmPhrase: restorePhrase.trim(),
          snapshotVersion:
            typeof restorePayload?.version === "string"
              ? restorePayload.version
              : "manomay-backup-v1",
          snapshot: restorePayload ?? undefined,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorNotice(d.error || "Restore validation failed.");
        return;
      }
      setRestorePhrase("");
      setRestoreFileName(null);
      setRestorePayload(null);
      setNotice(d.message);
      await loadAdmin();
    } finally {
      setBusyAction(false);
    }
  };

  const grossGmv = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((sum, o) => sum + o.totalAmount, 0);
  const netCommission = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((sum, o) => sum + o.platformFee, 0);
  const flaggedCount = reviews.filter((r) => r.isFlagged && !r.isHidden).length;

  const analytics = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== "cancelled");
    const avgOrderValue =
      validOrders.length > 0 ? Math.round(grossGmv / validOrders.length) : 0;
    const deliveredCount = orders.filter((o) => o.status === "delivered").length;
    const completionRate =
      validOrders.length > 0
        ? Math.round((deliveredCount / validOrders.length) * 100)
        : 0;
    const paidRevenue = validOrders
      .filter((o) => o.paymentStatus === "paid")
      .reduce((sum, o) => sum + o.totalAmount, 0);

    const statusCounts: Record<OrderDTO["status"], number> = {
      placed: 0,
      preparing: 0,
      ready: 0,
      delivered: 0,
      cancelled: 0,
    };
    const stallBuckets = new Map<
      string,
      { shopId: string; shopName: string; orders: number; gmv: number; fees: number }
    >();
    const dishBuckets = new Map<
      string,
      { name: string; qty: number; revenue: number; isVeg: boolean }
    >();

    for (const s of shops) {
      stallBuckets.set(s.id, {
        shopId: s.id,
        shopName: s.name,
        orders: 0,
        gmv: 0,
        fees: 0,
      });
    }

    let vegItemCount = 0;
    let nonVegItemCount = 0;

    for (const o of orders) {
      statusCounts[o.status] = (statusCounts[o.status] ?? 0) + 1;
      if (o.status === "cancelled") continue;

      const sb = stallBuckets.get(o.shopId) ?? {
        shopId: o.shopId,
        shopName: o.shopName,
        orders: 0,
        gmv: 0,
        fees: 0,
      };
      sb.orders += 1;
      sb.gmv += o.totalAmount;
      sb.fees += o.platformFee;
      stallBuckets.set(o.shopId, sb);

      for (const item of o.items) {
        if (item.isVeg) vegItemCount += item.quantity;
        else nonVegItemCount += item.quantity;

        const db = dishBuckets.get(item.productId) ?? {
          name: item.name,
          qty: 0,
          revenue: 0,
          isVeg: item.isVeg,
        };
        db.qty += item.quantity;
        db.revenue += item.price * item.quantity;
        dishBuckets.set(item.productId, db);
      }
    }

    const stallPerformance = Array.from(stallBuckets.values()).sort(
      (a, b) => b.gmv - a.gmv
    );
    const maxStallGmv = Math.max(1, ...stallPerformance.map((s) => s.gmv));
    const topDishes = Array.from(dishBuckets.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 6);
    const customerCount = users.filter((u) => u.role === "customer").length;
    const vendorUserCount = users.filter((u) => u.role === "vendor").length;
    const totalPayoutsRequested = payouts.reduce((sum, p) => sum + p.amount, 0);

    return {
      validOrdersCount: validOrders.length,
      avgOrderValue,
      completionRate,
      paidRevenue,
      statusCounts,
      stallPerformance,
      maxStallGmv,
      topDishes,
      vegItemCount,
      nonVegItemCount,
      customerCount,
      vendorUserCount,
      totalPayoutsRequested,
    };
  }, [orders, shops, users, payouts, grossGmv]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
      {/* Dense Command Sidebar on desktop; compact horizontal tabs on < lg */}
      <aside className="lg:col-span-3 space-y-4">
        <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-3.5 sm:p-4 space-y-3 sm:space-y-4">
          <div>
            <span className="mono-num inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-[#2D5A43]">
              {isOwner && <Crown className="h-3 w-3 text-[#C98A1C]" />}
              {isOwner ? "MANOMAY OWNER · MULTI-PARK" : "FOOD PARK ADMIN · SCOPED"}
            </span>
            <h1 className="mt-1 font-serif text-xl sm:text-2xl font-bold">Governance</h1>
            <div className="mt-0.5 sm:mt-1 mono-num text-[11px] font-semibold text-[#1E1B18] truncate">
              {activePark.name}
            </div>
            <div className="mono-num text-[10px] text-[#6B645C] truncate">
              {activePark.city}
            </div>
          </div>

          {isOwner && parks.length > 0 && (
            <div className="pt-2 border-t border-[#EAE4DA]">
              <label className="block mono-num text-[10px] font-semibold uppercase tracking-wider text-[#6B645C] mb-1">
                Active Food Park
              </label>
              <select
                value={activePark.id}
                onChange={(e) => loadAdmin(e.target.value)}
                className="min-h-[40px] mono-num w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-2.5 text-xs font-semibold focus:outline-none"
              >
                {parks.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.city})
                  </option>
                ))}
              </select>
            </div>
          )}

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
            {[
              { id: "health", label: "Platform Health", icon: Activity },
              ...(isOwner
                ? [
                    {
                      id: "parks",
                      label: `Food Parks & Admins (${parks.length})`,
                      icon: Building2,
                    },
                  ]
                : []),
              { id: "tables", label: `Tables & Direct QR (${tableLinks.length})`, icon: QrCode },
              { id: "analytics", label: "Analytics & Insights", icon: BarChart3 },
              { id: "verification", label: `Vendor Verification (${shops.length})`, icon: Store },
              ...(isOwner
                ? [{ id: "users", label: `User Directory (${users.length})`, icon: Users }]
                : []),
              { id: "transactions", label: `Transactions (${orders.length})`, icon: Download },
              { id: "moderation", label: `Moderation (${flaggedCount} flagged)`, icon: ShieldAlert },
              ...(isOwner
                ? [{ id: "system", label: "Settings & Backups", icon: Database }]
                : []),
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as AdminTab)}
                  className={`min-h-[40px] shrink-0 lg:w-full flex items-center gap-2 rounded-[4px] px-3 py-2 text-xs font-semibold border whitespace-nowrap transition-colors ${
                    active
                      ? "border-[#1E1B18] bg-[#1E1B18] text-[#FAF8F4]"
                      : "border-[#EAE4DA] lg:border-transparent bg-[#FAF8F4] lg:bg-transparent hover:border-[#EAE4DA] hover:bg-[#FAF8F4]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="pt-2 sm:pt-3 border-t border-[#EAE4DA] grid grid-cols-2 lg:grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => loadAdmin()}
              disabled={refreshing}
              className="min-h-[40px] w-full inline-flex items-center justify-center gap-1.5 rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-2.5 py-2 text-xs font-semibold text-[#1E1B18] hover:bg-[#EAE4DA]/50 disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${refreshing ? "animate-spin" : ""}`} />
              <span>{refreshing ? "Refreshing…" : "Refresh Data"}</span>
            </button>
            <a
              href={isOwner ? "/api/admin/export" : `/api/admin/export?parkId=${encodeURIComponent(activePark.id)}`}
              className="min-h-[40px] stamp-btn w-full inline-flex items-center justify-center gap-1.5 bg-[#1E1B18] text-[#FAF8F4] px-2.5 py-2 text-xs font-semibold whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span>{isOwner ? "Global (.XLSX)" : "Park (.XLSX)"}</span>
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
        {errorNotice && (
          <div className="rounded-[4px] border border-[#C84B31] bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#C84B31]">
            {errorNotice}
          </div>
        )}

        {/* 1. PLATFORM HEALTH & TV BOARD CONTROL */}
        {tab === "health" && (
          <div className="space-y-6">
            <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Tv
                    className={`h-5 w-5 ${
                      activePark.tvBoardEnabled !== false
                        ? "text-[#2D5A43]"
                        : "text-[#C84B31]"
                    }`}
                  />
                  <div>
                    <div className="mono-num text-[10px] font-semibold uppercase tracking-widest text-[#6B645C]">
                      HALL DISPLAY CONNECTION · {activePark.name}
                    </div>
                    <h2 className="font-serif text-xl font-bold">
                      TV Token Board:{" "}
                      <span
                        className={
                          activePark.tvBoardEnabled !== false
                            ? "text-[#2D5A43]"
                            : "text-[#C84B31]"
                        }
                      >
                        {activePark.tvBoardEnabled !== false
                          ? "CONNECTED"
                          : "DISABLED"}
                      </span>
                    </h2>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() =>
                      handleToggleTvBoard(activePark.tvBoardEnabled === false)
                    }
                    className={`stamp-btn px-4 py-2 text-xs font-semibold disabled:opacity-60 ${
                      activePark.tvBoardEnabled !== false
                        ? "bg-[#FFFFFF] text-[#C84B31]"
                        : "bg-[#2D5A43] text-[#FFFFFF]"
                    }`}
                  >
                    {activePark.tvBoardEnabled !== false
                      ? "Disable TV Board"
                      : "Connect TV Board"}
                  </button>
                </div>
              </div>
              <p className="text-xs text-[#6B645C]">
                {activePark.tvBoardEnabled !== false
                  ? "Food park Hall TV Token Board is live for diners (users only) to view real-time KOT ready screens."
                  : "TV Board is disabled for this Food Park. The TV Board option is hidden from customer navigation."}
              </p>
            </section>

            <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="mono-num text-[10px] font-semibold uppercase tracking-widest text-[#2D5A43]">
                  TABLE QR INVENTORY
                </div>
                <div className="font-serif text-lg font-bold">
                  {tableLinks.length} Active Tables with Direct Signed QR Codes
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTab("tables")}
                className="stamp-btn inline-flex items-center gap-1.5 bg-[#C84B31] text-[#FFFFFF] px-4 py-2 text-xs font-semibold"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>Manage Tables &amp; Direct QR →</span>
              </button>
            </section>

            {/* Audit Trail (shown on Platform Health tab) */}
            <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5">
              <h2 className="font-serif text-xl font-bold mb-3">
                Immutable Governance Audit Log
              </h2>
              <div className="space-y-2">
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-[#6B645C]">
                    No governance actions logged yet.
                  </p>
                ) : (
                  auditLogs.map((log) => (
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
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {/* 1A. TABLES & DIRECT QR */}
        {tab === "tables" && (
          <div className="space-y-6">
            <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#2D5A43]" />
                  <h2 className="mono-num text-xs font-semibold uppercase tracking-widest">
                    TABLES &amp; DIRECT HMAC-SIGNED QR CODES ({tableLinks.length})
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleAddTables({ batchCount: 5 })}
                    className="rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold hover:bg-[#EAE4DA]/60 disabled:opacity-60"
                  >
                    + Quick Add 5 Tables
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold hover:bg-[#FAF8F4]"
                  >
                    <Printer className="h-3.5 w-3.5 text-[#C84B31]" />
                    <span>Print All QRs</span>
                  </button>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newTableInput.trim()) return;
                  handleAddTables({ tableInput: newTableInput });
                }}
                className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-[#EAE4DA]"
              >
                <input
                  type="text"
                  value={newTableInput}
                  onChange={(e) => setNewTableInput(e.target.value.toUpperCase())}
                  placeholder="Enter table no (e.g. 22, PATIO-1, or 1-12 for range)"
                  className="flex-1 min-h-[42px] mono-num text-xs rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busyAction || !newTableInput.trim()}
                  className="min-h-[42px] stamp-btn inline-flex items-center justify-center gap-1.5 bg-[#C84B31] text-[#FFFFFF] px-4 py-2 text-xs font-semibold disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Table &amp; Generate QR</span>
                </button>
              </form>

              {tableLinks.length === 0 ? (
                <p className="text-xs text-[#6B645C]">
                  No tables configured yet. Add a table above to generate its direct QR code.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {tableLinks.map((item) => (
                    <TableQrCodeCard
                      key={item.table}
                      table={item.table}
                      sig={item.sig}
                      href={item.href}
                      parkName={activePark.name}
                      busy={busyAction}
                      onRemove={handleRemoveTable}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* 1B. OWNER-ONLY: MULTIPLE FOOD PARKS & PARK ADMINS */}
        {tab === "parks" && isOwner && (
          <div className="space-y-6">
            {/* Create & Edit Food Parks */}
            <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="mono-num text-[10px] font-semibold uppercase tracking-widest text-[#C98A1C]">
                    OWNER-ONLY GOVERNANCE
                  </span>
                  <h2 className="font-serif text-2xl font-bold">
                    Food Parks Directory &amp; Name Editor
                  </h2>
                </div>
                <span className="mono-num text-xs font-semibold text-[#2D5A43]">
                  {parks.length} ACTIVE PARKS
                </span>
              </div>

              <form
                onSubmit={handleCreatePark}
                className="rounded-[4px] border border-[#EAE4DA] bg-[#FAF8F4] p-4 space-y-3"
              >
                <div className="mono-num text-[11px] font-semibold uppercase tracking-wider text-[#1E1B18]">
                  + Add New Food Park
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <input
                    type="text"
                    required
                    value={newParkName}
                    onChange={(e) => setNewParkName(e.target.value)}
                    placeholder="Food Park Name (e.g. Manomay Plaza · Koramangala)"
                    className="min-h-[40px] rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-3 focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={newParkCity}
                    onChange={(e) => setNewParkCity(e.target.value)}
                    placeholder="City (e.g. Bengaluru)"
                    className="min-h-[40px] rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-3 focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={newParkAddress}
                    onChange={(e) => setNewParkAddress(e.target.value)}
                    placeholder="Street / Full Address"
                    className="min-h-[40px] rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-3 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={newParkGst}
                    onChange={(e) => setNewParkGst(e.target.value)}
                    placeholder="GST Number (optional)"
                    className="min-h-[40px] mono-num rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-3 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busyAction}
                  className="stamp-btn inline-flex items-center gap-1.5 bg-[#C84B31] text-[#FFFFFF] px-4 py-2 text-xs font-semibold disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create Food Park</span>
                </button>
              </form>

              <div className="space-y-3">
                {parks.map((p) => {
                  const draft = parkEdits[p.id] ?? {
                    name: p.name,
                    city: p.city,
                    address: p.address,
                  };
                  return (
                    <div
                      key={p.id}
                      className="rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="mono-num text-[11px] font-semibold text-[#C84B31]">
                          {p.id} · {p.activeTables} TABLES
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await loadAdmin(p.id);
                            setTab("tables");
                          }}
                          className="mono-num text-[11px] font-semibold text-[#2D5A43] hover:underline"
                        >
                          Manage Tables &amp; Direct QR →
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                        <div>
                          <label className="block mono-num text-[10px] uppercase text-[#6B645C] mb-1">
                            Food Park Name
                          </label>
                          <input
                            type="text"
                            value={draft.name}
                            onChange={(e) =>
                              setParkEdits((prev) => ({
                                ...prev,
                                [p.id]: { ...draft, name: e.target.value },
                              }))
                            }
                            className="min-h-[38px] w-full rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-2.5 font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block mono-num text-[10px] uppercase text-[#6B645C] mb-1">
                            City
                          </label>
                          <input
                            type="text"
                            value={draft.city}
                            onChange={(e) =>
                              setParkEdits((prev) => ({
                                ...prev,
                                [p.id]: { ...draft, city: e.target.value },
                              }))
                            }
                            className="min-h-[38px] w-full rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-2.5"
                          />
                        </div>
                        <div>
                          <label className="block mono-num text-[10px] uppercase text-[#6B645C] mb-1">
                            Address
                          </label>
                          <input
                            type="text"
                            value={draft.address}
                            onChange={(e) =>
                              setParkEdits((prev) => ({
                                ...prev,
                                [p.id]: { ...draft, address: e.target.value },
                              }))
                            }
                            className="min-h-[38px] w-full rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-2.5"
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => handleUpdatePark(p.id)}
                          className="stamp-btn inline-flex items-center gap-1.5 bg-[#1E1B18] text-[#FAF8F4] px-3.5 py-1.5 text-xs font-semibold disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Save Food Park Details</span>
                        </button>
                        {p.id !== "park-indiranagar-01" && (
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => handleDeletePark(p.id)}
                            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#C84B31] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#C84B31] hover:bg-[#C84B31] hover:text-[#FFFFFF] transition-colors disabled:opacity-60"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete Park</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Owner-Only: Create Admin for Different Food Parks */}
            <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="mono-num text-[10px] font-semibold uppercase tracking-widest text-[#2D5A43]">
                    OWNER EXCLUSIVE RIGHT · SUPABASE AUTH SYNCED
                  </span>
                  <h2 className="font-serif text-2xl font-bold">
                    Create Food-Park Admin
                  </h2>
                  <p className="text-xs text-[#6B645C]">
                    Assign an isolated Admin login synced to Supabase Auth for a specific Food Park. Park Admins manage stalls, tables, QRs, and orders only for their assigned park.
                  </p>
                </div>
              </div>

              <form
                onSubmit={handleCreateParkAdmin}
                className="rounded-[4px] border border-[#EAE4DA] bg-[#FAF8F4] p-4 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <input
                    type="text"
                    required
                    value={paName}
                    onChange={(e) => setPaName(e.target.value)}
                    placeholder="Admin Full Name"
                    className="min-h-[40px] rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-3 focus:outline-none"
                  />
                  <input
                    type="email"
                    required
                    value={paEmail}
                    onChange={(e) => setPaEmail(e.target.value)}
                    placeholder="Admin Email (e.g. koramangala@manomay.in)"
                    className="min-h-[40px] rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-3 focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    minLength={6}
                    value={paPassword}
                    onChange={(e) => setPaPassword(e.target.value)}
                    placeholder="Password (min 6 chars)"
                    className="min-h-[40px] rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-3 focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    minLength={4}
                    value={paMfaCode}
                    onChange={(e) => setPaMfaCode(e.target.value)}
                    placeholder="MFA Code (e.g. 551122)"
                    className="min-h-[40px] mono-num rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-3 focus:outline-none"
                  />
                  <select
                    value={paParkId}
                    onChange={(e) => setPaParkId(e.target.value)}
                    className="min-h-[40px] mono-num sm:col-span-2 rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-3 font-semibold focus:outline-none"
                  >
                    {parks.map((p) => (
                      <option key={p.id} value={p.id}>
                        Assign Park: {p.name} ({p.city})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={busyAction}
                  className="stamp-btn inline-flex items-center gap-1.5 bg-[#2D5A43] text-[#FFFFFF] px-4 py-2 text-xs font-semibold disabled:opacity-60"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Create Food Park Admin</span>
                </button>
              </form>

              {parkAdmins.length === 0 ? (
                <p className="text-xs text-[#6B645C]">
                  No Food-Park Admins created yet.
                </p>
              ) : (
                <>
                  <div className="md:hidden space-y-3">
                    {parkAdmins.map((pa) => (
                      <div
                        key={pa.id}
                        className="border border-[#EAE4DA] bg-[#FAF8F4] rounded-[4px] p-3.5 space-y-2 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold truncate">{pa.name}</div>
                            <div className="mono-num text-[11px] text-[#6B645C] truncate">
                              {pa.email}
                            </div>
                          </div>
                          <span
                            className={`mono-num font-bold shrink-0 ${
                              pa.active ? "text-[#2D5A43]" : "text-[#C84B31]"
                            }`}
                          >
                            {pa.active ? "ACTIVE" : "DISABLED"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] border-t border-[#EAE4DA] pt-2">
                          <span className="truncate font-medium">{pa.parkName}</span>
                          <span className="mono-num font-semibold shrink-0">MFA {pa.mfaCode}</span>
                        </div>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => handleToggleParkAdmin(pa.id, !pa.active)}
                          className={`min-h-[38px] w-full mono-num px-3 py-1.5 rounded-[4px] border text-xs font-semibold disabled:opacity-60 ${
                            pa.active
                              ? "border-[#C84B31] text-[#C84B31] bg-[#FFFFFF]"
                              : "border-[#2D5A43] text-[#2D5A43] bg-[#FFFFFF]"
                          }`}
                        >
                          {pa.active ? "Disable Access" : "Activate Access"}
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="hidden md:block border border-[#EAE4DA] rounded-[4px] overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#1E1B18] bg-[#FAF8F4] mono-num text-[10px] uppercase text-[#6B645C]">
                          <th className="p-3">Admin</th>
                          <th className="p-3">Assigned Food Park</th>
                          <th className="p-3">MFA Code</th>
                          <th className="p-3">Status</th>
                          <th className="p-3 text-right">Access</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAE4DA]">
                        {parkAdmins.map((pa) => (
                          <tr key={pa.id}>
                            <td className="p-3">
                              <div className="font-semibold">{pa.name}</div>
                              <div className="mono-num text-[11px] text-[#6B645C]">
                                {pa.email}
                              </div>
                            </td>
                            <td className="p-3 font-medium">{pa.parkName}</td>
                            <td className="p-3 mono-num font-semibold">{pa.mfaCode}</td>
                            <td className="p-3 mono-num">
                              {pa.active ? (
                                <span className="text-[#2D5A43] font-bold">ACTIVE</span>
                              ) : (
                                <span className="text-[#C84B31] font-bold">DISABLED</span>
                              )}
                            </td>
                            <td className="p-3 text-right">
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => handleToggleParkAdmin(pa.id, !pa.active)}
                                className={`mono-num px-3 py-1 rounded-[4px] border text-xs font-semibold disabled:opacity-60 ${
                                  pa.active
                                    ? "border-[#C84B31] text-[#C84B31]"
                                    : "border-[#2D5A43] text-[#2D5A43]"
                                }`}
                              >
                                {pa.active ? "Disable" : "Activate"}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          </div>
        )}

        {/* 1B. PLATFORM ANALYTICS */}
        {tab === "analytics" && (
          <div className="space-y-6">
            <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 mono-num">
              <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
                <div className="text-[10px] text-[#6B645C]">AVG ORDER VALUE</div>
                <div className="text-2xl font-bold mt-1">₹{analytics.avgOrderValue}</div>
              </div>
              <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
                <div className="text-[10px] text-[#6B645C]">COMPLETION RATE</div>
                <div className="text-2xl font-bold text-[#2D5A43] mt-1">
                  {analytics.completionRate}%
                </div>
              </div>
              <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
                <div className="text-[10px] text-[#6B645C]">LIVE MENU DISHES</div>
                <div className="text-2xl font-bold mt-1">{products.length}</div>
              </div>
              <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
                <div className="text-[10px] text-[#6B645C]">ACCOUNTS (C / V)</div>
                <div className="text-2xl font-bold text-[#C84B31] mt-1">
                  {analytics.customerCount} / {analytics.vendorUserCount}
                </div>
              </div>
            </section>

            {/* Revenue & Orders by Stall */}
            <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-2xl font-bold">
                    Stall Revenue Breakdown
                  </h2>
                  <p className="text-xs text-[#6B645C]">
                    Paid volume: ₹{analytics.paidRevenue} · Payouts queued: ₹
                    {analytics.totalPayoutsRequested}
                  </p>
                </div>
                <span className="mono-num text-xs font-semibold text-[#2D5A43]">
                  {analytics.validOrdersCount} VALID ORDERS
                </span>
              </div>

              {analytics.stallPerformance.length === 0 ? (
                <p className="text-xs text-[#6B645C]">
                  No stall revenue metrics yet. Metrics update automatically as vendors join and orders come in.
                </p>
              ) : (
                <div className="space-y-3">
                  {analytics.stallPerformance.map((st) => {
                    const widthPct = Math.round((st.gmv / analytics.maxStallGmv) * 100);
                    return (
                      <div key={st.shopId} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold truncate min-w-0">{st.shopName}</span>
                          <span className="mono-num text-[#6B645C] shrink-0">
                            {st.orders} orders ·{" "}
                            <strong className="text-[#1E1B18]">₹{st.gmv}</strong> (fee ₹
                            {st.fees})
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-[4px] bg-[#FAF8F4] border border-[#EAE4DA] overflow-hidden">
                          <div
                            style={{ width: `${Math.max(widthPct, st.gmv > 0 ? 4 : 0)}%` }}
                            className="h-full bg-[#C84B31] transition-all"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Funnel & Top Dishes */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 space-y-3">
                <h3 className="font-serif text-xl font-bold">Order Fulfillment Funnel</h3>
                {(["placed", "preparing", "ready", "delivered", "cancelled"] as const).map(
                  (stage) => {
                    const count = analytics.statusCounts[stage];
                    const pct =
                      orders.length > 0 ? Math.round((count / orders.length) * 100) : 0;
                    return (
                      <div key={stage} className="space-y-1 text-xs">
                        <div className="flex justify-between mono-num">
                          <span className="uppercase font-semibold">{stage}</span>
                          <span>
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-[4px] bg-[#FAF8F4] border border-[#EAE4DA] overflow-hidden">
                          <div
                            style={{ width: `${pct}%` }}
                            className={`h-full ${
                              stage === "cancelled"
                                ? "bg-[#C84B31]"
                                : stage === "delivered" || stage === "ready"
                                  ? "bg-[#2D5A43]"
                                  : "bg-[#C98A1C]"
                            }`}
                          />
                        </div>
                      </div>
                    );
                  }
                )}
              </section>

              <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-xl font-bold">Top Ordered Plates</h3>
                  <span className="mono-num text-[11px] text-[#6B645C]">
                    VEG {analytics.vegItemCount} · NON-VEG {analytics.nonVegItemCount}
                  </span>
                </div>
                {analytics.topDishes.length === 0 ? (
                  <p className="text-xs text-[#6B645C]">
                    No dish sales recorded yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {analytics.topDishes.map((dish, idx) => (
                      <div
                        key={dish.name}
                        className="flex items-center justify-between gap-2 rounded-[4px] border border-[#EAE4DA] bg-[#FAF8F4] px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="mono-num font-bold text-[#C84B31] shrink-0">
                            #{idx + 1}
                          </span>
                          <span className="font-semibold truncate">{dish.name}</span>
                        </div>
                        <span className="mono-num shrink-0">
                          {dish.qty} sold · <strong>₹{dish.revenue}</strong>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* 2. VENDOR VERIFICATION QUEUE */}
        {tab === "verification" && (
          <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 space-y-4">
            <h2 className="font-serif text-2xl font-bold">
              Vendor KYC & Verification
            </h2>
            {shops.length === 0 ? (
              <p className="text-xs text-[#6B645C]">
                No vendor stalls have registered yet.
              </p>
            ) : (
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
                    <div className="flex flex-wrap items-center gap-2">
                      {isOwner && parks.length > 0 && (
                        <select
                          aria-label={`Assign ${shop.name} to Food Park`}
                          disabled={busyAction}
                          value={shop.parkId}
                          onChange={(e) => assignVendorPark(shop.id, e.target.value)}
                          className="mono-num rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#1E1B18] focus:outline-none disabled:opacity-60"
                        >
                          {parks.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      )}
                      {(["verified", "pending_review", "suspended"] as VerificationStatus[]).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={busyAction}
                            onClick={() => verifyVendor(shop.id, st)}
                            className={`mono-num px-3 py-1.5 rounded-[4px] border text-xs font-semibold uppercase disabled:opacity-60 ${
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
            )}
          </section>
        )}

        {/* 3. GLOBAL USER DIRECTORY */}
        {tab === "users" && (
          <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px]">
            {users.length === 0 ? (
              <div className="p-6 text-xs text-[#6B645C]">
                No registered consumer or vendor accounts found yet.
              </div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-[#EAE4DA]">
                  {users.map((u) => (
                    <div key={u.id} className="p-4 space-y-2 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{u.name}</div>
                          <div className="text-[#6B645C] mono-num text-[11px] truncate">
                            {u.email}
                          </div>
                        </div>
                        <span
                          className={`mono-num font-bold shrink-0 ${
                            u.isBanned ? "text-[#C84B31]" : "text-[#2D5A43]"
                          }`}
                        >
                          {u.isBanned ? "BANNED" : "ACTIVE"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mono-num text-[11px] text-[#6B645C]">
                        <span className="uppercase">{u.role}</span>
                        <span>{u.loyaltyPoints} pts</span>
                      </div>
                      {u.role !== "super-admin" && (
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => toggleBan(u.id, !u.isBanned)}
                          className={`min-h-[38px] w-full mono-num inline-flex items-center justify-center gap-1 rounded-[4px] border px-3 py-1.5 text-xs font-semibold disabled:opacity-60 ${
                            u.isBanned
                              ? "border-[#2D5A43] text-[#2D5A43]"
                              : "border-[#C84B31] text-[#C84B31]"
                          }`}
                        >
                          <Ban className="h-3 w-3" />
                          <span>{u.isBanned ? "Restore Account" : "Ban User"}</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="hidden md:block overflow-x-auto">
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
                                disabled={busyAction}
                                onClick={() => toggleBan(u.id, !u.isBanned)}
                                className={`mono-num inline-flex items-center gap-1 rounded-[4px] border px-3 py-1 text-xs font-semibold disabled:opacity-60 ${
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
                </div>
              </>
            )}
          </section>
        )}

        {/* 4. TRANSACTION LOGS */}
        {tab === "transactions" && (
          <section className="space-y-5">
            <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px]">
              {orders.length === 0 ? (
                <div className="p-6 text-xs text-[#6B645C]">
                  No orders or transactions recorded yet.
                </div>
              ) : (
                <>
                  <div className="md:hidden divide-y divide-[#EAE4DA]">
                    {orders.map((o) => (
                      <div key={o.id} className="p-4 space-y-1.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <span className="mono-num font-bold text-[#1E1B18]">
                            {o.receiptCode} · {o.kotCode}
                          </span>
                          <span className="mono-num text-[11px] font-semibold uppercase text-[#2D5A43]">
                            {o.status}
                          </span>
                        </div>
                        <div className="font-medium truncate">{o.shopName}</div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mono-num text-[11px] text-[#6B645C]">
                          <span>
                            Sub ₹{o.subtotal} · Fee ₹{o.platformFee}
                          </span>
                          <span className="uppercase">{o.paymentStatus}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="hidden md:block overflow-x-auto">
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
                </>
              )}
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
            {reviews.length === 0 ? (
              <p className="text-xs text-[#6B645C]">
                No diner reviews submitted yet.
              </p>
            ) : (
              reviews.map((rev) => (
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
                      disabled={busyAction}
                      onClick={() => moderateReview(rev.id, "approve")}
                      className="mono-num px-3 py-1.5 rounded-[4px] border border-[#2D5A43] text-[#2D5A43] text-xs font-semibold disabled:opacity-60"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => moderateReview(rev.id, "hide")}
                      className="mono-num px-3 py-1.5 rounded-[4px] border border-[#C84B31] text-[#C84B31] text-xs font-semibold disabled:opacity-60"
                    >
                      Hide
                    </button>
                  </div>
                </div>
              ))
            )}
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
                className="pt-3 border-t border-[#EAE4DA] space-y-2.5"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2 text-xs font-semibold cursor-pointer hover:bg-[#EAE4DA]/50">
                    <Upload className="h-3.5 w-3.5 text-[#2D5A43]" />
                    <span>
                      {restoreFileName ? restoreFileName : "Choose Snapshot (.JSON)"}
                    </span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={handleSnapshotFileChange}
                      className="sr-only"
                    />
                  </label>
                  <span className="mono-num text-[11px] text-[#6B645C]">
                    {restorePayload
                      ? "Snapshot loaded & ready to restore"
                      : "Optional: attach exported backup JSON"}
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={restorePhrase}
                    onChange={(e) => setRestorePhrase(e.target.value)}
                    placeholder='Type "RESTORE PRODUCTION" to confirm'
                    className="flex-1 mono-num text-xs rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
                  />
                  <button
                    type="submit"
                    disabled={busyAction}
                    className="stamp-btn bg-[#C84B31] text-[#FFFFFF] px-4 py-2 text-xs font-semibold disabled:opacity-60"
                  >
                    {restorePayload ? "Restore Snapshot" : "Validate & Queue Restore"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
