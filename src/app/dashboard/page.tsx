"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  Heart,
  LogOut,
  Package,
  Search,
  ShoppingBag,
  Star,
  User,
  XCircle,
} from "lucide-react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { DietMark } from "@/components/DietMark";
import { ThumbDock } from "@/components/ThumbDock";
import {
  mergeWithLiveLedger,
  subscribeLiveSync,
  syncLiveLedgerUser,
} from "@/lib/live-sync";
import { useCartStore } from "@/store/useCartStore";
import type {
  OrderDTO,
  ProductDTO,
  ReviewDTO,
  UserProfileDTO,
} from "@/types/manomay";

export default function UserDashboardPage() {
  const { addItem, bindUserSession, ownerUserId, parkId, tableNumber } = useCartStore();
  const activeMenuHref = `/menu?park=${encodeURIComponent(
    parkId || "park-indiranagar-01"
  )}&table=${encodeURIComponent((tableNumber || "TBL-08").replace("TBL-", ""))}`;
  const [section, setSection] = useState<"overview" | "orders" | "wishlist" | "profile">(
    "overview"
  );
  const [profile, setProfile] = useState<UserProfileDTO | null>(null);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [wishlistProducts, setWishlistProducts] = useState<ProductDTO[]>([]);
  const [reviews, setReviews] = useState<ReviewDTO[]>([]);

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  // Review composer state
  const [reviewTarget, setReviewTarget] = useState<{
    productId: string;
    productName: string;
    shopId: string;
    orderId: string;
  } | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  // Profile form state
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editDiet, setEditDiet] = useState<"all" | "veg" | "jain">("all");

  const loadDashboard = async (qVal = query, stVal = statusFilter) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/dashboard?q=${encodeURIComponent(qVal)}&status=${encodeURIComponent(stVal)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        const activeUid: string | undefined = data.profile?.id;
        if (activeUid) {
          bindUserSession(activeUid);
          syncLiveLedgerUser(activeUid);
        }
        setProfile(data.profile);
        const mergedOrders = mergeWithLiveLedger(data.orders ?? [], {
          userId: activeUid || ownerUserId || "unauthenticated",
        }).filter((ord) =>
          stVal === "all" ? true : ord.status === stVal
        );
        setOrders(mergedOrders);
        setWishlistProducts(data.wishlistProducts ?? []);
        setReviews(data.reviews ?? []);
        if (data.profile) {
          setEditName(data.profile.name);
          setEditPhone(data.profile.phone);
          setEditAddress(data.profile.savedAddress);
          setEditDiet(data.profile.dietaryPreference);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    const es = new EventSource("/api/events/stream");
    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data);
        if (parsed.type === "order_updated") loadDashboard();
      } catch {
        // Ignore keepalive
      }
    };
    const unsubSync = subscribeLiveSync(() => {
      const uid = useCartStore.getState().ownerUserId;
      if (!uid) return;
      setOrders((prev) =>
        mergeWithLiveLedger(prev, { userId: uid }).filter((ord) =>
          statusFilter === "all" ? true : ord.status === statusFilter
        )
      );
    });
    const poll = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadDashboard();
      }
    }, 3000);
    return () => {
      es.close();
      unsubSync();
      clearInterval(poll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCancelOrder = async (orderId: string) => {
    setNotice(null);
    const res = await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "cancel_order", orderId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice(data.error || "Unable to cancel order.");
      return;
    }
    setNotice(`Order ${data.order.kotCode} cancelled & refunded.`);
    loadDashboard();
  };

  const handleToggleWishlist = async (productId: string) => {
    await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_wishlist", productId }),
    });
    loadDashboard();
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget || !comment.trim()) return;
    const res = await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "review_product",
        ...reviewTarget,
        rating,
        comment,
      }),
    });
    if (res.ok) {
      setReviewTarget(null);
      setComment("");
      setNotice("Verified review published.");
      loadDashboard();
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_profile",
        name: editName,
        phone: editPhone,
        savedAddress: editAddress,
        dietaryPreference: editDiet,
      }),
    });
    if (res.ok) {
      setNotice("Profile & preferences saved.");
      loadDashboard();
    }
  };

  const activeOrder = orders.find(
    (o) => o.status !== "delivered" && o.status !== "cancelled"
  );

  const stageStep = (status: OrderDTO["status"]) => {
    if (status === "placed") return 1;
    if (status === "preparing") return 2;
    if (status === "ready") return 3;
    if (status === "delivered") return 4;
    return 0;
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1E1B18] pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-8">
      <BroadsheetHeader />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        {/* Left Navigation Rail on desktop; compact horizontal tabs on mobile */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="mono-num text-[10px] uppercase tracking-widest text-[#6B645C]">
                  CONSUMER WORKSPACE
                </div>
                <div className="mt-1 font-serif text-lg sm:text-xl font-bold truncate">
                  {profile?.name || "Account"}
                </div>
                <div className="text-xs text-[#6B645C] truncate">{profile?.email}</div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/auth/role?scope=all", { method: "DELETE" });
                  bindUserSession(null);
                  syncLiveLedgerUser(null);
                  window.location.assign("/login/consumer");
                }}
                className="lg:hidden min-h-[38px] shrink-0 mono-num inline-flex items-center gap-1 rounded-[4px] border border-[#EAE4DA] px-2.5 text-[11px] font-semibold text-[#C84B31]"
              >
                <LogOut className="h-3 w-3" />
                <span>Sign Out</span>
              </button>
            </div>

            <nav className="mt-3 sm:mt-4 flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
              {[
                { id: "overview", label: "Overview", icon: Package },
                { id: "orders", label: `Order History (${orders.length})`, icon: ShoppingBag },
                { id: "wishlist", label: `Wishlist (${wishlistProducts.length})`, icon: Heart },
                { id: "profile", label: "Profile & Address", icon: User },
              ].map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id as typeof section)}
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

            <div className="hidden lg:flex mt-4 pt-3 border-t border-[#EAE4DA] items-center justify-between">
              <Link href={activeMenuHref} className="mono-num text-[11px] text-[#6B645C] hover:text-[#1E1B18]">
                Back to Menu
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/auth/role?scope=all", { method: "DELETE" });
                  bindUserSession(null);
                  syncLiveLedgerUser(null);
                  window.location.assign("/login/consumer");
                }}
                className="mono-num inline-flex items-center gap-1 text-[11px] text-[#C84B31] hover:underline"
              >
                <LogOut className="h-3 w-3" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="lg:col-span-9 space-y-6">
          {/* Top Search/Filter Utility Bar */}
          <div className="border border-[#EAE4DA] bg-[#FFFFFF] rounded-[4px] p-3.5 sm:p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="w-full sm:flex-1 min-h-[42px] flex items-center gap-2 rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2">
              <Search className="h-4 w-4 text-[#6B645C] shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  loadDashboard(e.target.value, statusFilter);
                }}
                placeholder="Search orders by KOT, stall, or dish…"
                className="w-full min-w-0 bg-transparent text-xs focus:outline-none"
              />
            </div>
            <div className="flex flex-nowrap sm:flex-wrap gap-1.5 w-full sm:w-auto overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
              {["all", "placed", "preparing", "ready", "delivered", "cancelled"].map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setStatusFilter(st);
                      loadDashboard(query, st);
                    }}
                    className={`min-h-[38px] shrink-0 mono-num px-2.5 py-1.5 rounded-[4px] border text-[11px] uppercase font-medium ${
                      statusFilter === st
                        ? "border-[#1E1B18] bg-[#1E1B18] text-[#FAF8F4]"
                        : "border-[#EAE4DA] bg-[#FAF8F4] text-[#1E1B18]"
                    }`}
                  >
                    {st}
                  </button>
                )
              )}
            </div>
          </div>

          {notice && (
            <div className="rounded-[4px] border border-[#2D5A43] bg-[#FFFFFF] px-4 py-2.5 text-xs font-medium text-[#2D5A43]">
              {notice}
            </div>
          )}

          {/* Top Hero Strip: Active Order Tracker + Loyalty Points Summary */}
          {(section === "overview" || section === "orders") && (
            <section className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-8 border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5">
                <div className="flex items-center justify-between">
                  <span className="mono-num text-[11px] font-semibold uppercase tracking-widest text-[#6B645C]">
                    REAL-TIME ORDER TRACKER
                  </span>
                  {activeOrder && (
                    <span className="mono-num text-xs font-bold text-[#C84B31]">
                      {activeOrder.kotCode} · {activeOrder.tableNumber}
                    </span>
                  )}
                </div>

                {activeOrder ? (
                  <div className="mt-3">
                    <div className="font-serif text-lg font-bold">
                      {activeOrder.stallNumber} · {activeOrder.shopName}
                    </div>
                    <p className="text-xs text-[#6B645C]">
                      {activeOrder.items.map((i) => `${i.name} ×${i.quantity}`).join(", ")}
                    </p>

                    <div className="mt-4 grid grid-cols-4 gap-2">
                      {["Placed", "Preparing", "Ready", "Delivered"].map((label, idx) => {
                        const active = stageStep(activeOrder.status) >= idx + 1;
                        return (
                          <div key={label}>
                            <div
                              className={`h-1.5 rounded-[2px] ${
                                active ? "bg-[#2D5A43]" : "bg-[#EAE4DA]"
                              }`}
                            />
                            <div
                              className={`mt-1 mono-num text-[10px] uppercase ${
                                active ? "text-[#2D5A43] font-semibold" : "text-[#9C9488]"
                              }`}
                            >
                              {label}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-[#6B645C]">
                    No active kitchen tickets in progress.{" "}
                    <Link href={activeMenuHref} className="text-[#C84B31] underline font-medium">
                      Browse Today’s Kitchens →
                    </Link>
                  </p>
                )}
              </div>

              <div className="md:col-span-4 border border-[#1E1B18] bg-[#1E1B18] text-[#FAF8F4] rounded-[4px] p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="mono-num text-[10px] uppercase tracking-widest text-[#D6CFC2]">
                    LOYALTY WALLET
                  </span>
                  <Award className="h-4 w-4 text-[#C98A1C]" />
                </div>
                <div className="mt-3">
                  <div className="mono-num text-3xl font-bold">
                    {profile?.loyaltyPoints ?? 420} <span className="text-sm font-normal">pts</span>
                  </div>
                  <div className="mt-1 text-xs text-[#D6CFC2]">
                    ≈ ₹{Math.round((profile?.loyaltyPoints ?? 420) * 0.25)} instant credit
                  </div>
                </div>
                <Link
                  href={activeMenuHref}
                  className="mt-4 inline-block mono-num text-[11px] font-semibold text-[#C98A1C] hover:underline"
                >
                  EARN 10 PTS / ₹100 SPENT →
                </Link>
              </div>
            </section>
          )}

          {/* Order History with Cancel & Review */}
          {(section === "overview" || section === "orders") && (
            <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#EAE4DA] pb-3">
                <h2 className="font-serif text-xl font-bold">Order History</h2>
                <span className="mono-num text-xs text-[#6B645C]">
                  {loading ? "Syncing…" : `${orders.length} records`}
                </span>
              </div>

              <div className="space-y-3">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-[4px] border border-[#EAE4DA] bg-[#FAF8F4] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="mono-num text-xs font-bold text-[#C84B31]">
                          {ord.kotCode}
                        </span>
                        <span className="mono-num text-[11px] uppercase px-2 py-0.5 rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF]">
                          {ord.status}
                        </span>
                        <span className="mono-num text-[11px] text-[#6B645C]">
                          {ord.receiptCode} · ₹{ord.totalAmount}
                        </span>
                      </div>
                      <div className="mt-1 font-serif text-base font-bold">
                        {ord.stallNumber} · {ord.shopName}
                      </div>
                      <div className="text-xs text-[#6B645C]">
                        {ord.items.map((i) => `${i.name} ×${i.quantity}`).join(", ")}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {ord.status === "placed" && (
                        <button
                          type="button"
                          onClick={() => handleCancelOrder(ord.id)}
                          className="min-h-[40px] mono-num inline-flex items-center gap-1 rounded-[4px] border border-[#C84B31] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#C84B31] hover:bg-[#C84B31] hover:text-[#FFFFFF]"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Cancel & Refund</span>
                        </button>
                      )}

                      {ord.items[0] && ord.status !== "cancelled" && (
                        <button
                          type="button"
                          onClick={() =>
                            setReviewTarget({
                              productId: ord.items[0].productId,
                              productName: ord.items[0].name,
                              shopId: ord.shopId,
                              orderId: ord.id,
                            })
                          }
                          className="min-h-[40px] mono-num inline-flex items-center gap-1 rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold hover:bg-[#1E1B18] hover:text-[#FAF8F4]"
                        >
                          <Star className="h-3.5 w-3.5 text-[#C98A1C]" />
                          <span>Review Dish</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Review Composer */}
          {reviewTarget && (
            <form
              onSubmit={handleSubmitReview}
              className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-lg font-bold">
                  Review: {reviewTarget.productName}
                </h3>
                <button
                  type="button"
                  onClick={() => setReviewTarget(null)}
                  className="mono-num text-xs text-[#6B645C]"
                >
                  Close
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className={`mono-num px-2.5 py-1 rounded-[4px] border text-xs ${
                      rating >= star
                        ? "border-[#C98A1C] bg-[#C98A1C] text-[#FFFFFF]"
                        : "border-[#EAE4DA]"
                    }`}
                  >
                    ★ {star}
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="How was the spice, temperature, and portion?"
                className="w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] p-2.5 text-xs"
              />
              <button
                type="submit"
                className="stamp-btn bg-[#2D5A43] text-[#FFFFFF] px-4 py-2 text-xs font-semibold"
              >
                Publish Verified Review
              </button>
            </form>
          )}

          {/* Wishlist Grid */}
          {(section === "overview" || section === "wishlist") && (
            <section className="border border-[#EAE4DA] bg-[#FFFFFF] rounded-[4px] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-bold">Saved Wishlist</h2>
                <span className="mono-num text-xs text-[#6B645C]">
                  {wishlistProducts.length} saved plates
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {wishlistProducts.map((prod) => (
                  <div
                    key={prod.id}
                    className="rounded-[4px] border border-[#EAE4DA] bg-[#FAF8F4] p-3.5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <DietMark isVeg={prod.isVeg} size="sm" />
                        <button
                          type="button"
                          onClick={() => handleToggleWishlist(prod.id)}
                          aria-label="Remove from wishlist"
                          className="text-[#C84B31]"
                        >
                          <Heart className="h-4 w-4 fill-[#C84B31]" />
                        </button>
                      </div>
                      <div className="mt-2 font-serif text-base font-bold">
                        {prod.name}
                      </div>
                      <div className="mono-num text-xs font-semibold mt-1">
                        ₹{prod.price}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        addItem(prod, {
                          id: prod.shopId,
                          name: "Food Park Counter",
                          stallNumber: "STALL",
                        })
                      }
                      className="mt-3 stamp-btn bg-[#FFFFFF] text-[#1E1B18] py-1.5 text-xs font-semibold"
                    >
                      + Move to Tray
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Profile Management */}
          {section === "profile" && (
            <form
              onSubmit={handleSaveProfile}
              className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-6 space-y-4"
            >
              <h2 className="font-serif text-2xl font-bold">Profile & Preferences</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block mono-num uppercase text-[#6B645C] mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block mono-num uppercase text-[#6B645C] mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block mono-num uppercase text-[#6B645C] mb-1">
                    Default Delivery / Drop-off Address
                  </label>
                  <input
                    type="text"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    className="w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block mono-num uppercase text-[#6B645C] mb-1">
                    Dietary Preference
                  </label>
                  <select
                    value={editDiet}
                    onChange={(e) =>
                      setEditDiet(e.target.value as "all" | "veg" | "jain")
                    }
                    className="w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
                  >
                    <option value="all">All Kitchens</option>
                    <option value="veg">Pure Veg Only</option>
                    <option value="jain">Jain Preferred</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="stamp-btn inline-flex items-center gap-2 bg-[#1E1B18] text-[#FAF8F4] px-5 py-2.5 text-xs font-semibold"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Save Profile</span>
              </button>
            </form>
          )}

          {/* Verified Reviews Snapshot */}
          {section === "overview" && reviews.length > 0 && (
            <section className="border border-[#EAE4DA] bg-[#FFFFFF] rounded-[4px] p-5">
              <h2 className="mono-num text-xs font-semibold uppercase tracking-widest text-[#6B645C] mb-3">
                RECENT VERIFIED REVIEWS ({reviews.length})
              </h2>
              <div className="space-y-2.5">
                {reviews.slice(0, 3).map((r) => (
                  <div
                    key={r.id}
                    className="rounded-[4px] border border-[#EAE4DA] bg-[#FAF8F4] p-3 text-xs"
                  >
                    <div className="flex justify-between">
                      <span className="font-semibold">{r.productName}</span>
                      <span className="mono-num text-[#C98A1C]">★ {r.rating}/5</span>
                    </div>
                    <p className="mt-1 text-[#6B645C]">{r.comment}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>
      <ThumbDock />
    </div>
  );
}
