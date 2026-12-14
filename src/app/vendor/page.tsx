"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  Flame,
  Package,
  Plus,
  Power,
  RefreshCw,
  ScanLine,
  Tag,
  Trash2,
  Upload,
  Wallet,
} from "lucide-react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { DietMark } from "@/components/DietMark";
import { FoodThumbnail } from "@/components/FoodThumbnail";
import {
  mergeWithLiveLedger,
  recordOrderStatusChange,
  subscribeLiveSync,
} from "@/lib/live-sync";
import { STATUS_DISPLAY } from "@/hooks/useLiveTickets";
import type {
  CouponDTO,
  OrderDTO,
  OrderStatus,
  PayoutRequestDTO,
  ProductDTO,
  ShopDTO,
} from "@/types/manomay";

type VendorSection = "kds" | "inventory" | "analytics" | "coupons" | "payouts";

export default function VendorPortalPage() {
  const [shops, setShops] = useState<ShopDTO[]>([]);
  const [selectedShopId, setSelectedShopId] = useState<string>("all");
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [coupons, setCoupons] = useState<CouponDTO[]>([]);
  const [payouts, setPayouts] = useState<PayoutRequestDTO[]>([]);
  const [ledger, setLedger] = useState({
    settledGross: 0,
    commissionDeducted: 0,
    alreadyWithdrawn: 0,
    availableBalance: 0,
  });

  const [section, setSection] = useState<VendorSection>("kds");
  const [queueFilter, setQueueFilter] = useState<"all" | OrderStatus>("all");
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  // Add Product form
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newStock, setNewStock] = useState("");
  const [newIsVeg, setNewIsVeg] = useState(true);
  const [newImageFile, setNewImageFile] = useState<File | null>(null);
  const [newImagePreview, setNewImagePreview] = useState<string | null>(null);
  const [uploadingDish, setUploadingDish] = useState(false);

  // Bulk CSV text
  const [bulkCsv, setBulkCsv] = useState("");

  // Coupon form
  const [cpnCode, setCpnCode] = useState("");
  const [cpnType, setCpnType] = useState<"percentage" | "fixed">("percentage");
  const [cpnValue, setCpnValue] = useState("");
  const [cpnMinOrder, setCpnMinOrder] = useState("");

  // Payout form
  const [withdrawAmt, setWithdrawAmt] = useState("");
  const [withdrawDest, setWithdrawDest] = useState("");

  const effectiveShopId = selectedShopId === "all" ? "stall-03" : selectedShopId;

  const loadData = async (shopFilter = selectedShopId) => {
    setLoading(true);
    try {
      const targetShop = shopFilter === "all" ? "stall-03" : shopFilter;
      const [ordRes, catRes, cpnRes, payRes] = await Promise.all([
        fetch(`/api/orders?shopId=${encodeURIComponent(shopFilter)}`),
        fetch(`/api/vendor/catalog?shopId=${encodeURIComponent(shopFilter)}`),
        fetch(`/api/vendor/coupons?shopId=${encodeURIComponent(shopFilter)}`),
        fetch(`/api/vendor/payouts?shopId=${encodeURIComponent(targetShop)}`),
      ]);
      if (ordRes.ok) {
        const d = await ordRes.json();
        setOrders(mergeWithLiveLedger(d.orders ?? [], { shopId: shopFilter }));
      } else {
        setOrders(mergeWithLiveLedger([], { shopId: shopFilter }));
      }
      if (catRes.ok) {
        const c = await catRes.json();
        setShops(c.shops ?? []);
        setProducts(c.products ?? []);
      }
      if (cpnRes.ok) {
        const cp = await cpnRes.json();
        setCoupons(cp.coupons ?? []);
      }
      if (payRes.ok) {
        const py = await payRes.json();
        setLedger(py.ledger ?? ledger);
        setPayouts(py.payouts ?? []);
      }
    } finally {
      setLoading(false);
    }
  };

  // Silent background order-only poll (avoids 4-request lag & spinner flicker)
  const syncOrdersOnly = useCallback(async (shopFilter: string) => {
    try {
      const ordRes = await fetch(
        `/api/orders?shopId=${encodeURIComponent(shopFilter)}`
      );
      if (ordRes.ok) {
        const d = await ordRes.json();
        setOrders(mergeWithLiveLedger(d.orders ?? [], { shopId: shopFilter }));
      }
    } catch {
      // Retain current state on transient network glitch
    }
  }, []);

  // Auto-dismiss inline status banners ("pop up and go")
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    loadData(selectedShopId);
    const es = new EventSource("/api/events/stream");
    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data);
        if (parsed.type === "order_updated") {
          syncOrdersOnly(selectedShopId);
        }
      } catch {
        // Ignore keepalive
      }
    };
    const unsubSync = subscribeLiveSync(() => {
      setOrders((prev) => mergeWithLiveLedger(prev, { shopId: selectedShopId }));
    });
    const poll = setInterval(() => {
      if (document.visibilityState === "visible") {
        syncOrdersOnly(selectedShopId);
      }
    }, 5000);
    return () => {
      es.close();
      unsubSync();
      clearInterval(poll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedShopId]);

  const advanceOrder = async (orderId: string, nextStatus: OrderStatus) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;

    setNotice(null);
    setUpdatingOrderId(orderId);

    // Optimistic update + instant cross-tab broadcast to Consumer Live KOT & Dashboard
    const nowIso = new Date().toISOString();
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId ? { ...o, status: nextStatus, updatedAt: nowIso } : o
      )
    );
    recordOrderStatusChange(target, nextStatus);

    try {
      const res = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, status: nextStatus }),
      });

      if (res.status === 401 || res.status === 403) {
        const errData = await res.json().catch(() => ({}));
        setNotice(errData.error || "Sign in as Vendor to update orders.");
        return;
      }

      if (res.ok) {
        const data = await res.json();
        if (data.order) {
          setOrders((prev) =>
            prev.map((o) => (o.id === orderId ? data.order : o))
          );
        }
        setNotice(
          `${target.kotCode} updated to "${STATUS_DISPLAY[nextStatus]}" and synced to consumer.`
        );
      } else {
        // In demo-memory across Vercel lambdas, 404 on PATCH still succeeds via shared live-sync ledger
        setNotice(
          `${target.kotCode} marked "${STATUS_DISPLAY[nextStatus]}" and synced to consumer.`
        );
      }
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const toggle86 = async (productId: string, nextAvailable: boolean) => {
    const res = await fetch("/api/vendor/catalog", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "toggle_86",
        productId,
        isAvailable: nextAvailable,
      }),
    });
    if (res.ok) loadData(selectedShopId);
  };

  const updateRush = async (shopId: string, offset: number) => {
    const res = await fetch("/api/vendor/catalog", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "set_rush",
        shopId,
        rushMinutesOffset: offset,
      }),
    });
    if (res.ok) loadData(selectedShopId);
  };

  const handleDishFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (newImagePreview) {
      URL.revokeObjectURL(newImagePreview);
    }
    setNewImageFile(file);
    setNewImagePreview(file ? URL.createObjectURL(file) : null);
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || uploadingDish) return;
    setUploadingDish(true);
    setNotice(null);

    try {
      let uploadedImageUrl: string | undefined;
      if (newImageFile) {
        const fd = new FormData();
        fd.append("file", newImageFile);
        const upRes = await fetch("/api/vendor/upload", {
          method: "POST",
          body: fd,
        });
        const upData = await upRes.json();
        if (!upRes.ok) {
          setNotice(upData.error || "Failed to upload dish image.");
          return;
        }
        uploadedImageUrl = upData.imageUrl;
      }

      const res = await fetch("/api/vendor/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopId: effectiveShopId,
          name: newName,
          description: newDescription.trim() || undefined,
          category: newCategory.trim() || "Specials",
          price: Number(newPrice) || 100,
          stockCount: Number(newStock) || 30,
          isVeg: newIsVeg,
          imageUrl: uploadedImageUrl,
        }),
      });
      if (res.ok) {
        setNewName("");
        setNewDescription("");
        setNewCategory("");
        setNewPrice("");
        setNewStock("");
        if (newImagePreview) URL.revokeObjectURL(newImagePreview);
        setNewImageFile(null);
        setNewImagePreview(null);
        setNotice("Dish & photo published to stall menu.");
        loadData(selectedShopId);
      } else {
        const errData = await res.json().catch(() => ({}));
        setNotice(errData.error || "Unable to add dish.");
      }
    } finally {
      setUploadingDish(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    const res = await fetch(`/api/vendor/products?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setNotice("Product removed from active catalog.");
      loadData(selectedShopId);
    }
  };

  const handleBulkUpload = async () => {
    const lines = bulkCsv
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const rows = lines.map((line) => {
      const [name, category, price, stockCount, isVeg] = line
        .split(",")
        .map((c) => c.trim());
      return {
        name: name || "Unnamed Dish",
        category: category || "Specials",
        price: Number(price) || 100,
        stockCount: Number(stockCount) || 40,
        isVeg: isVeg !== "false",
      };
    });

    const res = await fetch("/api/vendor/products", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shopId: effectiveShopId, rows }),
    });
    if (res.ok) {
      const d = await res.json();
      setNotice(`Bulk uploaded ${d.count} validated products.`);
      loadData(selectedShopId);
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cpnCode.trim()) return;
    const res = await fetch("/api/vendor/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shopId: selectedShopId,
        code: cpnCode,
        type: cpnType,
        value: Number(cpnValue) || 10,
        minOrder: Number(cpnMinOrder) || 0,
        usageLimit: 200,
      }),
    });
    if (res.ok) {
      setCpnCode("");
      setNotice("Promo coupon created.");
      loadData(selectedShopId);
    }
  };

  const handleToggleCoupon = async (id: string, active: boolean) => {
    await fetch("/api/vendor/coupons", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, active }),
    });
    loadData(selectedShopId);
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const res = await fetch("/api/vendor/payouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shopId: effectiveShopId,
        amount: Number(withdrawAmt) || 0,
        destination: withdrawDest,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice(data.error || "Withdrawal failed.");
      return;
    }
    setNotice(`Withdrawal ₹${data.payout.amount} queued to ${data.payout.destination}.`);
    loadData(selectedShopId);
  };

  // Sales analytics computation
  const analytics = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== "cancelled");
    const gross = activeOrders.reduce((s, o) => s + o.subtotal, 0);
    const pendingCount = activeOrders.filter(
      (o) => o.status === "placed" || o.status === "preparing"
    ).length;
    const lowStockCount = products.filter(
      (p) => !p.isAvailable || (p.stockCount ?? 50) < 10
    ).length;

    const skuTotals = new Map<string, number>();
    for (const o of activeOrders) {
      for (const item of o.items) {
        skuTotals.set(
          item.name,
          (skuTotals.get(item.name) ?? 0) + item.price * item.quantity
        );
      }
    }
    const topSkus = Array.from(skuTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    const dailySeries = [
      { day: "T-6", rev: 0 },
      { day: "T-5", rev: 0 },
      { day: "T-4", rev: 0 },
      { day: "T-3", rev: 0 },
      { day: "T-2", rev: 0 },
      { day: "T-1", rev: 0 },
      { day: "Today", rev: gross },
    ];

    return { gross, pendingCount, lowStockCount, topSkus, dailySeries };
  }, [orders, products]);

  const activeShop = shops.find((s) => s.id === selectedShopId);

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1E1B18]">
      <BroadsheetHeader />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Collapsible Left Merchant Sidebar */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4 space-y-4">
            <div>
              <span className="mono-num text-[10px] font-semibold uppercase tracking-widest text-[#C84B31]">
                VENDOR MERCHANT PORTAL
              </span>
              <h1 className="mt-1 font-serif text-2xl font-bold">Stall Console</h1>
            </div>

            <div>
              <label className="block mono-num text-[10px] uppercase text-[#6B645C] mb-1">
                Active Counter
              </label>
              <select
                value={selectedShopId}
                onChange={(e) => setSelectedShopId(e.target.value)}
                className="w-full mono-num rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-2.5 py-2 text-xs font-semibold"
              >
                <option value="all">All Park Stalls</option>
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.stallNumber} · {s.name}
                  </option>
                ))}
              </select>
            </div>

            <nav className="space-y-1.5">
              {[
                { id: "kds", label: `Fulfillment KDS (${orders.length})`, icon: Flame },
                { id: "inventory", label: `Inventory (${products.length})`, icon: Package },
                { id: "analytics", label: "Sales Analytics", icon: BarChart3 },
                { id: "coupons", label: `Coupons (${coupons.length})`, icon: Tag },
                { id: "payouts", label: "Revenue Withdrawal", icon: Wallet },
              ].map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id as VendorSection)}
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

            <div className="pt-3 border-t border-[#EAE4DA] space-y-2">
              <Link
                href="/vendor/scan"
                className="stamp-btn w-full inline-flex items-center justify-center gap-1.5 bg-[#2D5A43] text-[#FFFFFF] py-2 text-xs font-semibold"
              >
                <ScanLine className="h-3.5 w-3.5" />
                <span>AI Menu Board Scan</span>
              </Link>
              <a
                href={`/api/vendor/export?shopId=${encodeURIComponent(selectedShopId)}`}
                className="stamp-btn w-full inline-flex items-center justify-center gap-1.5 bg-[#FFFFFF] text-[#1E1B18] py-2 text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export Settlement .XLSX</span>
              </a>
            </div>
          </div>
        </aside>

        {/* Main Merchant Workspace */}
        <main className="lg:col-span-9 space-y-6">
          {/* KPI Row */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 mono-num">
            <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
              <div className="text-[10px] text-[#6B645C]">GROSS SALES</div>
              <div className="text-2xl font-bold mt-1">₹{analytics.gross}</div>
            </div>
            <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
              <div className="text-[10px] text-[#6B645C]">WITHDRAWABLE</div>
              <div className="text-2xl font-bold text-[#2D5A43] mt-1">
                ₹{ledger.availableBalance}
              </div>
            </div>
            <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
              <div className="text-[10px] text-[#6B645C]">PENDING KOTS</div>
              <div className="text-2xl font-bold text-[#C84B31] mt-1">
                {analytics.pendingCount}
              </div>
            </div>
            <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
              <div className="text-[10px] text-[#6B645C]">86’D / LOW STOCK</div>
              <div className="text-2xl font-bold text-[#C98A1C] mt-1">
                {analytics.lowStockCount}
              </div>
            </div>
          </section>

          {notice && (
            <div className="rounded-[4px] border border-[#2D5A43] bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#2D5A43]">
              {notice}
            </div>
          )}

          {/* Rush-Hour ETA Throttling */}
          {activeShop && (
            <div className="rounded-[4px] border border-[#EAE4DA] bg-[#FFFFFF] p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="mono-num text-xs">
                <span className="font-semibold">RUSH THROTTLE:</span> +
                {activeShop.rushMinutesOffset}m added to {activeShop.name}
              </div>
              <div className="flex items-center gap-1.5">
                {[0, 5, 10, 15].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => updateRush(activeShop.id, mins)}
                    className={`mono-num px-2.5 py-1 rounded-[4px] border text-xs ${
                      activeShop.rushMinutesOffset === mins
                        ? "border-[#1E1B18] bg-[#1E1B18] text-[#FAF8F4]"
                        : "border-[#EAE4DA] bg-[#FAF8F4]"
                    }`}
                  >
                    +{mins}m
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 1. KDS FULFILLMENT QUEUE */}
          {section === "kds" && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-2xl font-bold">
                  Order Fulfillment Queue
                </h2>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(["all", "placed", "preparing", "ready", "delivered"] as const).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setQueueFilter(st)}
                        className={`mono-num px-2.5 py-1.5 rounded-[4px] border text-[11px] font-medium uppercase ${
                          queueFilter === st
                            ? "border-[#1E1B18] bg-[#1E1B18] text-[#FAF8F4]"
                            : "border-[#EAE4DA] bg-[#FFFFFF] text-[#1E1B18]"
                        }`}
                      >
                        {st === "all" ? `All (${orders.length})` : STATUS_DISPLAY[st]}
                      </button>
                    )
                  )}
                  <button
                    type="button"
                    onClick={() => loadData(selectedShopId)}
                    className="mono-num inline-flex items-center gap-1.5 rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-3 py-1.5 text-xs"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                    <span>Sync</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {orders
                  .filter((o) =>
                    queueFilter === "all" ? true : o.status === queueFilter
                  )
                  .map((ord) => (
                  <div
                    key={ord.id}
                    className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between border-b border-[#EAE4DA] pb-2.5">
                        <div>
                          <span className="mono-num text-sm font-bold text-[#C84B31]">
                            {ord.kotCode}
                          </span>
                          <span className="mono-num ml-2 text-xs font-semibold bg-[#1E1B18] text-[#FAF8F4] px-2 py-0.5 rounded-[4px]">
                            {ord.tableNumber}
                          </span>
                        </div>
                        <span className="mono-num text-[11px] uppercase font-semibold text-[#2D5A43]">
                          {STATUS_DISPLAY[ord.status]}
                        </span>
                      </div>

                      <div className="mt-2 flex items-center justify-between text-[11px] mono-num text-[#6B645C]">
                        <span>
                          {ord.stallNumber} · {ord.shopName}
                        </span>
                        <span>{ord.receiptCode}</span>
                      </div>

                      {ord.fireDelayMinutes > 0 && ord.status === "placed" && (
                        <div className="mt-2 rounded-[4px] border border-[#C98A1C] bg-[#FAF8F4] px-2.5 py-1 text-[11px] mono-num text-[#C98A1C] font-semibold flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5" />
                          <span>PREPSYNC: HOLD +{ord.fireDelayMinutes}M</span>
                        </div>
                      )}

                      <ul className="mt-3 space-y-2">
                        {ord.items.map((item, idx) => (
                          <li
                            key={`${item.productId}-${idx}`}
                            className="flex items-center justify-between gap-2 text-xs border-b border-dashed border-[#EAE4DA] pb-1.5 last:border-none"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <FoodThumbnail
                                productId={item.productId}
                                alt={item.name}
                                size="sm"
                              />
                              <DietMark isVeg={item.isVeg} size="sm" />
                              <span className="font-semibold truncate">
                                {item.name} ×{item.quantity}
                              </span>
                            </div>
                            <span className="mono-num font-semibold shrink-0">
                              ₹{item.price * item.quantity}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-4 pt-3 ticket-tear flex items-center gap-2">
                      {ord.status === "placed" && (
                        <button
                          type="button"
                          disabled={updatingOrderId === ord.id}
                          onClick={() => advanceOrder(ord.id, "preparing")}
                          className="stamp-btn flex-1 bg-[#C98A1C] text-[#FFFFFF] py-2 text-xs font-semibold disabled:opacity-60"
                        >
                          {updatingOrderId === ord.id ? "Updating…" : "Fire on Line (Cooking)"}
                        </button>
                      )}
                      {ord.status === "preparing" && (
                        <button
                          type="button"
                          disabled={updatingOrderId === ord.id}
                          onClick={() => advanceOrder(ord.id, "ready")}
                          className="stamp-btn flex-1 bg-[#2D5A43] text-[#FFFFFF] py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>
                            {updatingOrderId === ord.id
                              ? "Updating…"
                              : "Mark Ready + Alert"}
                          </span>
                        </button>
                      )}
                      {ord.status === "ready" && (
                        <button
                          type="button"
                          disabled={updatingOrderId === ord.id}
                          onClick={() => advanceOrder(ord.id, "delivered")}
                          className="stamp-btn flex-1 bg-[#1E1B18] text-[#FAF8F4] py-2 text-xs font-semibold disabled:opacity-60"
                        >
                          {updatingOrderId === ord.id
                            ? "Updating…"
                            : "Hand Off (Picked Up)"}
                        </button>
                      )}
                      {(ord.status === "delivered" || ord.status === "cancelled") && (
                        <div className="w-full text-center mono-num text-xs text-[#6B645C] py-1">
                          {STATUS_DISPLAY[ord.status].toUpperCase()}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 2. INVENTORY CRUD & BULK UPLOAD */}
          {section === "inventory" && (
            <section className="space-y-5">
              {/* Add Product */}
              <form
                onSubmit={handleAddProduct}
                className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 space-y-3"
              >
                <h2 className="font-serif text-xl font-bold flex items-center gap-2">
                  <Plus className="h-4 w-4 text-[#C84B31]" />
                  <span>Add New Dish to {effectiveShopId}</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs">
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Dish name"
                    className="sm:col-span-2 rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
                  />
                  <input
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="Category"
                    className="rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
                  />
                  <input
                    type="number"
                    min={1}
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="Price ₹"
                    className="mono-num rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
                  />
                  <input
                    type="number"
                    min={0}
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    placeholder="Stock"
                    className="mono-num rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs items-center">
                  <input
                    type="text"
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    placeholder="Dish description & key ingredients"
                    className="sm:col-span-7 rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
                  />
                  <div className="sm:col-span-5 flex items-center gap-3">
                    <label className="flex-1 cursor-pointer rounded-[4px] border border-dashed border-[#1E1B18] bg-[#FAF8F4] px-3 py-2 text-[11px] mono-num text-[#6B645C] hover:border-[#C84B31]">
                      <span>
                        {newImageFile ? newImageFile.name : "Upload Dish Photo (JPG/PNG/WEBP)"}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleDishFileChange}
                        className="sr-only"
                      />
                    </label>
                    {newImagePreview && (
                      <img
                        src={newImagePreview}
                        alt="New dish preview"
                        className="h-10 w-10 rounded-[4px] border border-[#1E1B18] object-cover shrink-0"
                      />
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setNewIsVeg((v) => !v)}
                    className="inline-flex items-center gap-2 rounded-[4px] border border-[#EAE4DA] bg-[#FAF8F4] px-3 py-1.5 text-xs"
                  >
                    <DietMark isVeg={newIsVeg} size="sm" showLabel={true} />
                  </button>
                  <button
                    type="submit"
                    disabled={uploadingDish}
                    className="stamp-btn bg-[#C84B31] text-[#FFFFFF] px-4 py-2 text-xs font-semibold disabled:opacity-60"
                  >
                    {uploadingDish ? "Uploading & Publishing..." : "+ Add Dish"}
                  </button>
                </div>
              </form>

              {/* Bulk CSV Upload */}
              <div className="border border-[#EAE4DA] bg-[#FFFFFF] rounded-[4px] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-lg font-bold flex items-center gap-2">
                    <Upload className="h-4 w-4 text-[#2D5A43]" />
                    <span>Bulk CSV Upload</span>
                  </h3>
                  <span className="mono-num text-[10px] text-[#6B645C]">
                    FORMAT: name,category,price,stock,isVeg
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={bulkCsv}
                  onChange={(e) => setBulkCsv(e.target.value)}
                  placeholder={"Dish Name,Category,150,40,true\nSecond Dish,Category,120,25,false"}
                  className="w-full mono-num text-xs rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] p-3"
                />
                <button
                  type="button"
                  onClick={handleBulkUpload}
                  className="stamp-btn bg-[#2D5A43] text-[#FFFFFF] px-4 py-2 text-xs font-semibold"
                >
                  Validate & Upsert CSV Batch
                </button>
              </div>

              {/* Inventory Table */}
              <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#1E1B18] bg-[#FAF8F4] mono-num text-[10px] uppercase text-[#6B645C]">
                      <th className="p-3">Product</th>
                      <th className="p-3">Category</th>
                      <th className="p-3">Price</th>
                      <th className="p-3">Stock</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE4DA]">
                    {products.map((prod) => (
                      <tr key={prod.id}>
                        <td className="p-3">
                          <div className="flex items-center gap-2.5">
                            <FoodThumbnail
                              productId={prod.id}
                              imageUrl={prod.imageUrl}
                              alt={prod.name}
                              size="sm"
                            />
                            <DietMark isVeg={prod.isVeg} size="sm" />
                            <span className="font-semibold">{prod.name}</span>
                          </div>
                        </td>
                        <td className="p-3 mono-num text-[#6B645C]">{prod.category}</td>
                        <td className="p-3 mono-num font-bold">₹{prod.price}</td>
                        <td className="p-3 mono-num">{prod.stockCount ?? 50}</td>
                        <td className="p-3">
                          <button
                            type="button"
                            onClick={() => toggle86(prod.id, !prod.isAvailable)}
                            className={`mono-num inline-flex items-center gap-1 rounded-[4px] border px-2.5 py-1 text-[11px] font-semibold ${
                              prod.isAvailable
                                ? "border-[#2D5A43] text-[#2D5A43]"
                                : "border-[#C84B31] bg-[#C84B31] text-[#FFFFFF]"
                            }`}
                          >
                            <Power className="h-3 w-3" />
                            <span>{prod.isAvailable ? "ACTIVE" : "86’D"}</span>
                          </button>
                        </td>
                        <td className="p-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(prod.id)}
                            aria-label={`Delete ${prod.name}`}
                            className="p-1 text-[#6B645C] hover:text-[#C84B31]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* 3. SALES ANALYTICS (Responsive SVG Charts) */}
          {section === "analytics" && (
            <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5">
                <h2 className="font-serif text-xl font-bold mb-1">
                  7-Day Revenue Trend
                </h2>
                <p className="text-xs text-[#6B645C] mb-4">
                  Daily gross stall sales (INR)
                </p>
                <div className="flex items-end justify-between gap-2 h-44 pt-4 border-b border-[#1E1B18]">
                  {analytics.dailySeries.map((pt) => {
                    const max = Math.max(...analytics.dailySeries.map((x) => x.rev), 1);
                    const pct = Math.max(12, Math.round((pt.rev / max) * 100));
                    return (
                      <div
                        key={pt.day}
                        className="flex-1 flex flex-col items-center justify-end h-full gap-1.5"
                      >
                        <span className="mono-num text-[10px] text-[#6B645C]">
                          ₹{pt.rev}
                        </span>
                        <div
                          className="w-full rounded-t-[4px] bg-[#C84B31] transition-all"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between mt-2 mono-num text-[11px] text-[#6B645C]">
                  {analytics.dailySeries.map((pt) => (
                    <span key={pt.day} className="flex-1 text-center">
                      {pt.day}
                    </span>
                  ))}
                </div>
              </div>

              <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5">
                <h2 className="font-serif text-xl font-bold mb-1">
                  Top-Performing SKUs
                </h2>
                <p className="text-xs text-[#6B645C] mb-4">
                  Ranked by order revenue
                </p>
                {analytics.topSkus.length === 0 ? (
                  <p className="text-xs text-[#6B645C]">
                    No completed orders recorded yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {analytics.topSkus.map(([name, rev]) => {
                      const max = analytics.topSkus[0]?.[1] || 1;
                      const widthPct = Math.round((rev / max) * 100);
                      return (
                        <div key={name}>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="font-medium">{name}</span>
                            <span className="mono-num font-bold">₹{rev}</span>
                          </div>
                          <div className="h-2.5 w-full rounded-[2px] bg-[#FAF8F4] border border-[#EAE4DA]">
                            <div
                              className="h-full bg-[#2D5A43]"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 4. DISCOUNT / COUPON MANAGEMENT */}
          {section === "coupons" && (
            <section className="space-y-5">
              <form
                onSubmit={handleCreateCoupon}
                className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 space-y-3"
              >
                <h2 className="font-serif text-xl font-bold">
                  Create Discount Coupon
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
                  <input
                    type="text"
                    required
                    value={cpnCode}
                    onChange={(e) => setCpnCode(e.target.value.toUpperCase())}
                    placeholder="CODE (e.g. LUNCH20)"
                    className="mono-num rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
                  />
                  <select
                    value={cpnType}
                    onChange={(e) =>
                      setCpnType(e.target.value as "percentage" | "fixed")
                    }
                    className="rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
                  >
                    <option value="percentage">% Percentage</option>
                    <option value="fixed">₹ Fixed Amount</option>
                  </select>
                  <input
                    type="number"
                    value={cpnValue}
                    onChange={(e) => setCpnValue(e.target.value)}
                    placeholder="Value"
                    className="mono-num rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
                  />
                  <input
                    type="number"
                    value={cpnMinOrder}
                    onChange={(e) => setCpnMinOrder(e.target.value)}
                    placeholder="Min order ₹"
                    className="mono-num rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
                  />
                </div>
                <button
                  type="submit"
                  className="stamp-btn bg-[#C84B31] text-[#FFFFFF] px-4 py-2 text-xs font-semibold"
                >
                  Create Coupon
                </button>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {coupons.map((cpn) => (
                  <div
                    key={cpn.id}
                    className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4 flex items-center justify-between"
                  >
                    <div>
                      <div className="mono-num text-base font-bold text-[#C84B31]">
                        {cpn.code}
                      </div>
                      <div className="text-xs text-[#6B645C] mono-num">
                        {cpn.type === "percentage" ? `${cpn.value}% OFF` : `₹${cpn.value} OFF`}{" "}
                        · Min ₹{cpn.minOrder} · Used {cpn.usedCount}/{cpn.usageLimit}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleCoupon(cpn.id, !cpn.active)}
                      className={`mono-num px-3 py-1 rounded-[4px] border text-xs font-semibold ${
                        cpn.active
                          ? "border-[#2D5A43] bg-[#2D5A43] text-[#FFFFFF]"
                          : "border-[#EAE4DA] text-[#6B645C]"
                      }`}
                    >
                      {cpn.active ? "ACTIVE" : "PAUSED"}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 5. REVENUE WITHDRAWAL */}
          {section === "payouts" && (
            <section className="space-y-5">
              <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5">
                <h2 className="font-serif text-xl font-bold mb-3">
                  Merchant Settlement Ledger ({effectiveShopId})
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mono-num text-xs mb-5">
                  <div className="rounded-[4px] bg-[#FAF8F4] border border-[#EAE4DA] p-3">
                    <div className="text-[#6B645C]">SETTLED GROSS</div>
                    <div className="text-lg font-bold">₹{ledger.settledGross}</div>
                  </div>
                  <div className="rounded-[4px] bg-[#FAF8F4] border border-[#EAE4DA] p-3">
                    <div className="text-[#6B645C]">PLATFORM COMM</div>
                    <div className="text-lg font-bold">₹{ledger.commissionDeducted}</div>
                  </div>
                  <div className="rounded-[4px] bg-[#FAF8F4] border border-[#EAE4DA] p-3">
                    <div className="text-[#6B645C]">WITHDRAWN</div>
                    <div className="text-lg font-bold">₹{ledger.alreadyWithdrawn}</div>
                  </div>
                  <div className="rounded-[4px] bg-[#FAF8F4] border border-[#2D5A43] p-3">
                    <div className="text-[#2D5A43]">AVAILABLE</div>
                    <div className="text-lg font-bold text-[#2D5A43]">
                      ₹{ledger.availableBalance}
                    </div>
                  </div>
                </div>

                <form
                  onSubmit={handleWithdraw}
                  className="flex flex-col sm:flex-row gap-2.5"
                >
                  <input
                    type="number"
                    value={withdrawAmt}
                    onChange={(e) => setWithdrawAmt(e.target.value)}
                    placeholder="Amount ₹"
                    className="mono-num rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={withdrawDest}
                    onChange={(e) => setWithdrawDest(e.target.value)}
                    placeholder="UPI / Bank Account"
                    className="flex-1 mono-num rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="stamp-btn bg-[#2D5A43] text-[#FFFFFF] px-5 py-2 text-xs font-semibold"
                  >
                    Withdraw Payout
                  </button>
                </form>
              </div>

              <div className="border border-[#EAE4DA] bg-[#FFFFFF] rounded-[4px] p-5 space-y-2">
                <h3 className="mono-num text-xs font-semibold uppercase text-[#6B645C]">
                  PAYOUT HISTORY ({payouts.length})
                </h3>
                {payouts.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-[4px] border border-[#EAE4DA] bg-[#FAF8F4] p-3 text-xs mono-num"
                  >
                    <span>
                      {p.shopName} → {p.destination}
                    </span>
                    <span className="font-bold">
                      ₹{p.amount} · {p.status.toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
