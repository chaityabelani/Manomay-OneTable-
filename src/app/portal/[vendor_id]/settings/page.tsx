"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Plus, Power, Save, Tag, Trash2, Upload, Wallet } from "lucide-react";
import { DietMark } from "@/components/DietMark";
import { FoodThumbnail } from "@/components/FoodThumbnail";
import type {
  CouponDTO,
  FoodParkDTO,
  PayoutRequestDTO,
  ProductDTO,
  ShopDTO,
} from "@/types/manomay";

export default function VendorProfileSettingsPage() {
  const { vendor_id } = useParams<{ vendor_id: string }>();
  const router = useRouter();
  const vendorId = decodeURIComponent(vendor_id);

  const [shop, setShop] = useState<ShopDTO | null>(null);
  const [parks, setParks] = useState<FoodParkDTO[]>([]);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [coupons, setCoupons] = useState<CouponDTO[]>([]);
  const [payouts, setPayouts] = useState<PayoutRequestDTO[]>([]);
  const [availableBalance, setAvailableBalance] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [togglingOpen, setTogglingOpen] = useState(false);
  const [togglingVegOnly, setTogglingVegOnly] = useState(false);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);

  // Profile fields
  const [name, setName] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [tagline, setTagline] = useState("");
  const [bio, setBio] = useState("");
  const [slug, setSlug] = useState("");
  const [parkId, setParkId] = useState("");
  const [isOpen, setIsOpen] = useState(true);
  const [isVegOnly, setIsVegOnly] = useState(false);

  // Add Dish fields
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newCategory, setNewCategory] = useState("Specials");
  const [newPrice, setNewPrice] = useState("");
  const [newStock, setNewStock] = useState("30");
  const [newIsVeg, setNewIsVeg] = useState(true);
  const [newFile, setNewFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [savingDish, setSavingDish] = useState(false);

  // Coupon, Bulk CSV & Payout fields
  const [bulkCsv, setBulkCsv] = useState("");
  const [cpnCode, setCpnCode] = useState("");
  const [cpnValue, setCpnValue] = useState("");
  const [withdrawAmt, setWithdrawAmt] = useState("");
  const [withdrawDest, setWithdrawDest] = useState("");

  const loadAll = useCallback(async () => {
    const [catRes, cpnRes, payRes] = await Promise.all([
      fetch("/api/vendor/catalog", { cache: "no-store" }),
      fetch("/api/vendor/coupons", { cache: "no-store" }),
      fetch("/api/vendor/payouts", { cache: "no-store" }),
    ]);
    if (catRes.ok) {
      const cat = await catRes.json();
      setParks(cat.parks ?? []);
      const s: ShopDTO | undefined = cat.shops?.[0];
      if (s) {
        setShop(s);
        setName(s.name);
        setCuisine(s.cuisine);
        setTagline(s.tagline);
        setBio(s.bio || "");
        setSlug(s.slug || s.id);
        setParkId(s.parkId);
        setIsOpen(s.isOpen);
        setIsVegOnly(Boolean(s.isVegOnly));
      }
      setProducts(cat.products ?? []);
    }
    if (cpnRes.ok) {
      const cp = await cpnRes.json();
      setCoupons(cp.coupons ?? []);
    }
    if (payRes.ok) {
      const py = await payRes.json();
      setAvailableBalance(py.ledger?.availableBalance ?? 0);
      setPayouts(py.payouts ?? []);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll, vendorId]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(t);
  }, [notice]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorNotice(null);
    const res = await fetch("/api/vendor/catalog", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_profile",
        name,
        cuisine,
        tagline,
        bio,
        slug,
        parkId: parkId || undefined,
        isOpen,
        isVegOnly,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorNotice(data.error || "Failed to save stall profile.");
      return;
    }
    if (data.shop) {
      setShop(data.shop);
      setIsOpen(data.shop.isOpen);
      setIsVegOnly(Boolean(data.shop.isVegOnly));
    }
    setNotice("Stall profile, Food Park assignment & status saved.");
    void loadAll();
    router.refresh();
  };

  const handleQuickToggleOpen = async () => {
    if (togglingOpen) return;
    setErrorNotice(null);
    setTogglingOpen(true);
    const nextOpen = !isOpen;
    try {
      const res = await fetch("/api/vendor/catalog", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_profile", isOpen: nextOpen }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.shop) {
        setErrorNotice(data.error || "Failed to update stall Open/Closed state.");
        return;
      }
      setShop(data.shop);
      setIsOpen(data.shop.isOpen);
      setNotice(
        data.shop.isOpen
          ? "Stall is now OPEN — accepting live customer orders."
          : "Stall is now CLOSED — ordering from your counter is blocked."
      );
      router.refresh();
    } catch {
      setErrorNotice("Network error while toggling stall status.");
    } finally {
      setTogglingOpen(false);
    }
  };

  const handleQuickToggleVegOnly = async () => {
    if (togglingVegOnly) return;
    setErrorNotice(null);
    setTogglingVegOnly(true);
    const nextVegOnly = !isVegOnly;
    try {
      const res = await fetch("/api/vendor/catalog", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_profile", isVegOnly: nextVegOnly }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.shop) {
        setErrorNotice(data.error || "Failed to update kitchen dietary type.");
        return;
      }
      setShop(data.shop);
      setIsVegOnly(Boolean(data.shop.isVegOnly));
      setNotice(
        data.shop.isVegOnly
          ? "Kitchen marked as Pure Veg Stall."
          : "Kitchen marked as Veg & Non-Veg Stall."
      );
      router.refresh();
    } catch {
      setErrorNotice("Network error while updating kitchen dietary mode.");
    } finally {
      setTogglingVegOnly(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] ?? null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setNewFile(picked);
    setPreviewUrl(picked ? URL.createObjectURL(picked) : null);
  };

  const handleAddDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || savingDish) return;
    setErrorNotice(null);
    setSavingDish(true);
    try {
      let imageUrl: string | undefined;
      if (newFile) {
        const fd = new FormData();
        fd.append("file", newFile);
        const up = await fetch("/api/vendor/upload", { method: "POST", body: fd });
        const upData = await up.json().catch(() => ({}));
        if (!up.ok) {
          setErrorNotice(upData.error || "Failed to upload dish photo.");
          return;
        }
        imageUrl = upData.imageUrl;
      }
      const res = await fetch("/api/vendor/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          description: newDesc.trim() || undefined,
          category: newCategory.trim() || "Specials",
          price: Number(newPrice) || 100,
          stockCount: Number(newStock) || 30,
          isVeg: newIsVeg,
          imageUrl,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorNotice(data.error || "Failed to publish dish.");
        return;
      }
      setNewName("");
      setNewDesc("");
      setNewPrice("");
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setNewFile(null);
      setPreviewUrl(null);
      setNotice(
        `"${data.product?.name || "Dish"}" published as ${newIsVeg ? "VEG" : "NON-VEG"} to your Food Park menu.`
      );
      void loadAll();
    } catch {
      setErrorNotice("Network error while adding dish.");
    } finally {
      setSavingDish(false);
    }
  };

  const toggle86 = async (productId: string, nextAvailable: boolean) => {
    setErrorNotice(null);
    setBusyProductId(productId);
    try {
      const res = await fetch("/api/vendor/catalog", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_86",
          productId,
          isAvailable: nextAvailable,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.product) {
        setErrorNotice(data.error || "Failed to update dish availability.");
        return;
      }
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? data.product : p))
      );
      setNotice(
        `${data.product.name} is now ${
          data.product.isAvailable ? "ACTIVE on menu" : "86'D (Sold Out)"
        }.`
      );
    } finally {
      setBusyProductId(null);
    }
  };

  const toggleVeg = async (productId: string, nextIsVeg: boolean) => {
    setErrorNotice(null);
    setBusyProductId(productId);
    try {
      const res = await fetch("/api/vendor/catalog", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_veg",
          productId,
          isVeg: nextIsVeg,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.product) {
        setErrorNotice(data.error || "Failed to update Veg/Non-Veg classification.");
        return;
      }
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? data.product : p))
      );
      setNotice(
        `${data.product.name} updated to ${
          data.product.isVeg ? "VEG (Green Dot)" : "NON-VEG (Red Triangle)"
        }.`
      );
    } finally {
      setBusyProductId(null);
    }
  };

  const deleteDish = async (id: string) => {
    setErrorNotice(null);
    setBusyProductId(id);
    try {
      const res = await fetch(`/api/vendor/products?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorNotice(data.error || "Failed to remove dish.");
        return;
      }
      setNotice("Dish removed from your menu.");
      void loadAll();
    } finally {
      setBusyProductId(null);
    }
  };

  const handleBulkUpload = async () => {
    setErrorNotice(null);
    const lines = bulkCsv
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const rows = lines
      .map((line) => {
        const [rawName, rawCat, rawPrice, rawStock, rawVeg] = line
          .split(",")
          .map((c) => c.trim());
        if (!rawName || !Number(rawPrice)) return null;
        const normalizedVeg = (rawVeg || "").toLowerCase();
        const isVeg = ![
          "false",
          "0",
          "no",
          "non-veg",
          "nonveg",
          "nv",
        ].includes(normalizedVeg);
        return {
          name: rawName,
          category: rawCat || "Specials",
          price: Number(rawPrice),
          stockCount: Number(rawStock) || 40,
          isVeg,
        };
      })
      .filter(Boolean);
    if (rows.length === 0) {
      setErrorNotice("Enter valid CSV lines: name,category,price,stock,isVeg");
      return;
    }
    const res = await fetch("/api/vendor/products", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorNotice(data.error || "Failed to import CSV batch.");
      return;
    }
    setBulkCsv("");
    setNotice(`Imported ${data.count} dishes from CSV.`);
    void loadAll();
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cpnCode.trim()) return;
    setErrorNotice(null);
    const res = await fetch("/api/vendor/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: cpnCode,
        type: "percentage",
        value: Number(cpnValue) || 10,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorNotice(data.error || "Failed to create coupon.");
      return;
    }
    setCpnCode("");
    setCpnValue("");
    setNotice("Stall coupon created.");
    void loadAll();
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/vendor/payouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: Number(withdrawAmt) || 0,
        destination: withdrawDest,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice(data.error || "Withdrawal failed.");
      return;
    }
    setWithdrawAmt("");
    setWithdrawDest("");
    setNotice(`Withdrawal ₹${data.payout.amount} queued.`);
    void loadAll();
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="mono-num text-[11px] font-semibold uppercase tracking-widest text-[#C84B31]">
          STALL CONFIGURATION
        </span>
        <h2 className="font-serif text-3xl font-bold">Profile & Settings</h2>
      </div>

      {errorNotice && (
        <div className="rounded-[4px] border border-[#C84B31] bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#C84B31]">
          {errorNotice}
        </div>
      )}

      {notice && (
        <div className="rounded-[4px] border border-[#2D5A43] bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#2D5A43]">
          {notice}
        </div>
      )}

      {/* 1. Stall Profile Settings */}
      <form
        onSubmit={handleSaveProfile}
        className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-xl font-bold">Public Profile & SEO</h3>
          {shop && (
            <span className="mono-num text-[11px] text-[#6B645C]">
              /vendors/{slug || shop.id}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block mono-num text-[10px] uppercase text-[#6B645C] mb-1">
              Stall Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
            />
          </div>
          <div>
            <label className="block mono-num text-[10px] uppercase text-[#6B645C] mb-1">
              Cuisine
            </label>
            <input
              type="text"
              value={cuisine}
              onChange={(e) => setCuisine(e.target.value)}
              className="w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
            />
          </div>
          <div>
            <label className="block mono-num text-[10px] uppercase text-[#6B645C] mb-1">
              Public SEO Slug
            </label>
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="mono-num w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
            />
          </div>
          <div>
            <label className="block mono-num text-[10px] uppercase text-[#6B645C] mb-1">
              Assigned Food Park
            </label>
            <select
              value={parkId}
              onChange={(e) => setParkId(e.target.value)}
              className="mono-num w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2 font-medium"
            >
              {parks.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.city}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block mono-num text-[10px] uppercase text-[#6B645C] mb-1">
              Tagline
            </label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
            />
          </div>
          <div>
            <label className="block mono-num text-[10px] uppercase text-[#6B645C] mb-1">
              Kitchen Story / Bio
            </label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] p-3"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={togglingOpen}
              onClick={handleQuickToggleOpen}
              className={`mono-num inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-xs font-semibold disabled:opacity-60 ${
                isOpen
                  ? "border-[#2D5A43] bg-[#2D5A43] text-[#FAF8F4]"
                  : "border-[#C84B31] bg-[#C84B31] text-[#FFFFFF]"
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              <span>
                {togglingOpen
                  ? "Updating..."
                  : isOpen
                    ? "Stall OPEN · Accepting Orders"
                    : "Stall CLOSED · Orders Blocked"}
              </span>
            </button>

            <button
              type="button"
              disabled={togglingVegOnly}
              onClick={handleQuickToggleVegOnly}
              className={`mono-num inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-xs font-semibold disabled:opacity-60 ${
                isVegOnly
                  ? "border-[#2D5A43] bg-[#FAF8F4] text-[#2D5A43]"
                  : "border-[#1E1B18] bg-[#FAF8F4] text-[#1E1B18]"
              }`}
            >
              <DietMark isVeg={isVegOnly} size="sm" />
              <span>
                {togglingVegOnly
                  ? "Updating..."
                  : isVegOnly
                    ? "Pure Veg Stall"
                    : "Veg & Non-Veg Stall"}
              </span>
            </button>
          </div>

          <button
            type="submit"
            className="min-h-[42px] w-full sm:w-auto stamp-btn inline-flex items-center justify-center gap-1.5 bg-[#1E1B18] text-[#FAF8F4] px-4 py-2 text-xs font-semibold"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save Profile</span>
          </button>
        </div>
      </form>

      {/* 2. Dish Management & Image Upload */}
      <form
        onSubmit={handleAddDish}
        className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-5 space-y-3"
      >
        <h3 className="font-serif text-xl font-bold flex items-center gap-2">
          <Plus className="h-4 w-4 text-[#C84B31]" />
          <span>Add Dish to Menu</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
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
            required
            value={newPrice}
            onChange={(e) => setNewPrice(e.target.value)}
            placeholder="Price ₹"
            className="mono-num rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs items-center">
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Short description"
            className="sm:col-span-6 rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
          />
          <input
            type="number"
            min={0}
            value={newStock}
            onChange={(e) => setNewStock(e.target.value)}
            placeholder="Stock"
            className="sm:col-span-2 mono-num rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
          />
          <div className="sm:col-span-4 flex items-center gap-2">
            <label className="flex-1 cursor-pointer rounded-[4px] border border-dashed border-[#1E1B18] bg-[#FAF8F4] px-3 py-2 text-[11px] mono-num text-[#6B645C]">
              <span>{newFile ? newFile.name : "Upload Photo"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Preview"
                className="h-9 w-9 rounded-[4px] border border-[#1E1B18] object-cover shrink-0"
              />
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div
            role="group"
            aria-label="Dish dietary type"
            className="inline-flex items-center rounded-[4px] border border-[#1E1B18] overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setNewIsVeg(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs mono-num font-semibold transition-colors ${
                newIsVeg
                  ? "bg-[#2D5A43] text-[#FAF8F4]"
                  : "bg-[#FFFFFF] text-[#1E1B18]"
              }`}
            >
              <DietMark isVeg={true} size="sm" />
              <span>VEG</span>
            </button>
            <button
              type="button"
              onClick={() => setNewIsVeg(false)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs mono-num font-semibold border-l border-[#1E1B18] transition-colors ${
                !newIsVeg
                  ? "bg-[#C84B31] text-[#FFFFFF]"
                  : "bg-[#FFFFFF] text-[#1E1B18]"
              }`}
            >
              <DietMark isVeg={false} size="sm" />
              <span>NON-VEG</span>
            </button>
          </div>
          <button
            type="submit"
            disabled={savingDish}
            className="stamp-btn bg-[#C84B31] text-[#FFFFFF] px-4 py-2 text-xs font-semibold disabled:opacity-60"
          >
            {savingDish ? "Publishing..." : "+ Add Dish"}
          </button>
        </div>
      </form>

      {/* Inventory: mobile card view + desktop table */}
      <div className="md:hidden space-y-3">
        {products.map((prod) => (
          <div
            key={prod.id}
            className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <FoodThumbnail
                  productId={prod.id}
                  imageUrl={prod.imageUrl}
                  alt={prod.name}
                  size="sm"
                />
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate">{prod.name}</div>
                  <div className="mono-num text-[11px] text-[#6B645C]">
                    {prod.category} · <strong className="text-[#1E1B18]">₹{prod.price}</strong>
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={busyProductId === prod.id}
                onClick={() => deleteDish(prod.id)}
                aria-label={`Delete ${prod.name}`}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-[4px] border border-[#EAE4DA] text-[#6B645C] hover:text-[#C84B31] disabled:opacity-60 shrink-0"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-dashed border-[#EAE4DA]">
              <button
                type="button"
                disabled={busyProductId === prod.id}
                onClick={() => toggleVeg(prod.id, !prod.isVeg)}
                className={`min-h-[40px] mono-num inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[4px] border text-[11px] font-semibold disabled:opacity-60 ${
                  prod.isVeg
                    ? "border-[#2D5A43] bg-[#FAF8F4] text-[#2D5A43]"
                    : "border-[#C84B31] bg-[#FAF8F4] text-[#C84B31]"
                }`}
              >
                <DietMark isVeg={prod.isVeg} size="sm" />
                <span>{prod.isVeg ? "VEG" : "NON-VEG"}</span>
              </button>
              <button
                type="button"
                disabled={busyProductId === prod.id}
                onClick={() => toggle86(prod.id, !prod.isAvailable)}
                className={`min-h-[40px] mono-num px-2.5 py-1.5 rounded-[4px] border text-[11px] font-semibold disabled:opacity-60 ${
                  prod.isAvailable
                    ? "border-[#2D5A43] text-[#2D5A43] bg-[#FAF8F4]"
                    : "border-[#C84B31] bg-[#C84B31] text-[#FFFFFF]"
                }`}
              >
                {prod.isAvailable ? "ACTIVE" : "86’D"}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden md:block border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#1E1B18] bg-[#FAF8F4] mono-num text-[10px] uppercase text-[#6B645C]">
              <th className="p-3">Dish</th>
              <th className="p-3">Category</th>
              <th className="p-3">Price</th>
              <th className="p-3">Veg / Non-Veg</th>
              <th className="p-3">Availability</th>
              <th className="p-3 text-right">Remove</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EAE4DA]">
            {products.map((prod) => (
              <tr key={prod.id}>
                <td className="p-3">
                  <div className="flex items-center gap-2">
                    <FoodThumbnail
                      productId={prod.id}
                      imageUrl={prod.imageUrl}
                      alt={prod.name}
                      size="sm"
                    />
                    <span className="font-semibold">{prod.name}</span>
                  </div>
                </td>
                <td className="p-3 mono-num text-[#6B645C]">{prod.category}</td>
                <td className="p-3 mono-num font-bold">₹{prod.price}</td>
                <td className="p-3">
                  <button
                    type="button"
                    disabled={busyProductId === prod.id}
                    onClick={() => toggleVeg(prod.id, !prod.isVeg)}
                    title="Click to switch Veg / Non-Veg"
                    className={`mono-num inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] border text-[11px] font-semibold disabled:opacity-60 ${
                      prod.isVeg
                        ? "border-[#2D5A43] bg-[#FAF8F4] text-[#2D5A43]"
                        : "border-[#C84B31] bg-[#FAF8F4] text-[#C84B31]"
                    }`}
                  >
                    <DietMark isVeg={prod.isVeg} size="sm" />
                    <span>{prod.isVeg ? "VEG" : "NON-VEG"}</span>
                  </button>
                </td>
                <td className="p-3">
                  <button
                    type="button"
                    disabled={busyProductId === prod.id}
                    onClick={() => toggle86(prod.id, !prod.isAvailable)}
                    className={`mono-num px-2.5 py-1 rounded-[4px] border text-[11px] font-semibold disabled:opacity-60 ${
                      prod.isAvailable
                        ? "border-[#2D5A43] text-[#2D5A43]"
                        : "border-[#C84B31] bg-[#C84B31] text-[#FFFFFF]"
                    }`}
                  >
                    {prod.isAvailable ? "ACTIVE" : "86’D"}
                  </button>
                </td>
                <td className="p-3 text-right">
                  <button
                    type="button"
                    disabled={busyProductId === prod.id}
                    onClick={() => deleteDish(prod.id)}
                    aria-label={`Delete ${prod.name}`}
                    className="p-1 text-[#6B645C] hover:text-[#C84B31] disabled:opacity-60"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Bulk CSV Import */}
      <div className="border border-[#EAE4DA] bg-[#FFFFFF] rounded-[4px] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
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
          className="w-full mono-num text-xs rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] p-3 focus:outline-none"
        />
        <button
          type="button"
          onClick={handleBulkUpload}
          className="stamp-btn bg-[#2D5A43] text-[#FFFFFF] px-4 py-2 text-xs font-semibold"
        >
          Validate & Upsert CSV Batch
        </button>
      </div>

      {/* 3. Coupons & Payouts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <form
          onSubmit={handleCreateCoupon}
          className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4 space-y-3"
        >
          <h3 className="font-serif text-lg font-bold flex items-center gap-2">
            <Tag className="h-4 w-4 text-[#C84B31]" />
            <span>Stall Coupons ({coupons.length})</span>
          </h3>
          <div className="flex flex-col sm:flex-row gap-2 text-xs">
            <input
              type="text"
              value={cpnCode}
              onChange={(e) => setCpnCode(e.target.value.toUpperCase())}
              placeholder="CODE20"
              className="min-h-[42px] flex-1 min-w-0 mono-num rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
            />
            <input
              type="number"
              value={cpnValue}
              onChange={(e) => setCpnValue(e.target.value)}
              placeholder="% Off"
              className="min-h-[42px] w-full sm:w-20 mono-num rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
            />
            <button
              type="submit"
              className="min-h-[42px] stamp-btn bg-[#1E1B18] text-[#FAF8F4] px-3 py-2 font-semibold"
            >
              Create
            </button>
          </div>
        </form>

        <form
          onSubmit={handleWithdraw}
          className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg font-bold flex items-center gap-2">
              <Wallet className="h-4 w-4 text-[#2D5A43]" />
              <span>Withdrawals</span>
            </h3>
            <span className="mono-num text-xs font-bold text-[#2D5A43]">
              Avail: ₹{availableBalance}
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 text-xs">
            <input
              type="number"
              min={1}
              value={withdrawAmt}
              onChange={(e) => setWithdrawAmt(e.target.value)}
              placeholder="Amount ₹"
              className="min-h-[42px] w-full sm:w-28 mono-num rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
            />
            <input
              type="text"
              value={withdrawDest}
              onChange={(e) => setWithdrawDest(e.target.value)}
              placeholder="UPI ID / Bank Ref"
              className="min-h-[42px] flex-1 min-w-0 rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-2"
            />
            <button
              type="submit"
              className="min-h-[42px] stamp-btn bg-[#2D5A43] text-[#FFFFFF] px-3 py-2 font-semibold"
            >
              Payout
            </button>
          </div>
          {payouts.length > 0 && (
            <div className="mono-num text-[10px] text-[#6B645C]">
              Latest: ₹{payouts[0].amount} → {payouts[0].destination} ({payouts[0].status})
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
