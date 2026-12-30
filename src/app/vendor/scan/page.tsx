"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ScanLine, Sparkles, Upload } from "lucide-react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { DietMark } from "@/components/DietMark";
import type { ScannedDish } from "@/lib/gemini-menu";
import type { ShopDTO } from "@/types/manomay";

interface EditableScannedDish extends ScannedDish {
  isAvailable: boolean;
}

export default function VendorMenuScanPage() {
  const [shops, setShops] = useState<ShopDTO[]>([]);
  const [shopId, setShopId] = useState("");
  const [rawMenuText, setRawMenuText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [scanning, setScanning] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [scanSource, setScanSource] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [dishes, setDishes] = useState<EditableScannedDish[]>([]);
  const [publishedMsg, setPublishedMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/vendor/catalog")
      .then((r) => r.json())
      .then((d) => {
        if (d.shops?.length) {
          setShops(d.shops);
          setShopId((prev) => prev || d.shops[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const handleScan = async () => {
    setScanning(true);
    setPublishedMsg(null);
    setScanError(null);
    try {
      const formData = new FormData();
      if (selectedFile) formData.append("file", selectedFile);
      if (rawMenuText.trim()) formData.append("menuText", rawMenuText.trim());

      const res = await fetch("/api/scan-menu", {
        method: "POST",
        body: formData,
      });
      if (res.ok) {
        const data = await res.json();
        setScanSource(data.source);
        if (data.error) setScanError(data.error);
        setDishes(
          (data.dishes ?? []).map((d: ScannedDish) => ({
            ...d,
            isAvailable: true,
          }))
        );
      }
    } finally {
      setScanning(false);
    }
  };

  const updateDish = (idx: number, patch: Partial<EditableScannedDish>) => {
    setDishes((prev) =>
      prev.map((d, i) => (i === idx ? { ...d, ...patch } : d))
    );
  };

  const handlePublish = async () => {
    if (dishes.length === 0) return;
    setPublishing(true);
    try {
      const res = await fetch("/api/scan-menu", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopId, dishes }),
      });
      if (res.ok) {
        const data = await res.json();
        setPublishedMsg(
          `Stamped & published ${data.publishedCount} verified items to live stall catalog!`
        );
      }
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F3EC] text-[#1C1917]">
      <BroadsheetHeader />
      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <Link
          href="/vendor"
          className="mono-num inline-flex items-center gap-1.5 text-xs font-medium text-[#6B645C] hover:text-[#1C1917]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>BACK TO VENDOR KDS</span>
        </Link>

        {/* AI Menu Enricher Input */}
        <section className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D6CFC2] pb-4">
            <div>
              <span className="mono-num text-[11px] font-semibold uppercase tracking-widest text-[#2D5A43]">
                GEMINI 2.5 FLASH · HUMAN-IN-THE-LOOP MENU ENRICHER
              </span>
              <h1 className="mt-1 font-serif text-3xl font-bold text-[#1C1917]">
                AI Menu Board Scanner & Verify Table
              </h1>
              <p className="mt-1 text-xs text-[#44403C]">
                Extracts dish name, INR price, category, FSSAI veg/non-veg status,
                prep minutes, and Jain/portion modifiers. Nothing goes live until
                verified below.
              </p>
            </div>

            <div>
              <label className="block mono-num text-[10px] uppercase text-[#6B645C] mb-1">
                Target Stall
              </label>
              <select
                value={shopId}
                onChange={(e) => setShopId(e.target.value)}
                className="mono-num rounded-[4px] border border-[#1C1917] bg-[#F6F3EC] px-3 py-2 text-xs font-semibold"
              >
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.stallNumber} · {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-[4px] border border-dashed border-[#1C1917] bg-[#F6F3EC] p-4 flex flex-col justify-between">
              <div>
                <div className="mono-num text-xs font-semibold flex items-center gap-1.5">
                  <Upload className="h-4 w-4 text-[#C84B31]" />
                  <span>UPLOAD MENU BOARD PHOTO</span>
                </div>
                <p className="mt-1 text-xs text-[#6B645C]">
                  JPG, PNG or WebP photograph of stall chalkboard or printed flex.
                </p>
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="mt-4 text-xs file:mr-3 file:rounded-[4px] file:border file:border-[#1C1917] file:bg-[#FCFBF7] file:px-3 file:py-1.5 file:text-xs file:font-semibold"
              />
            </div>

            <div>
              <label className="block mono-num text-xs font-semibold mb-1.5">
                OR PASTE RAW MENU BOARD TEXT
              </label>
              <textarea
                rows={4}
                value={rawMenuText}
                onChange={(e) => setRawMenuText(e.target.value)}
                placeholder="Paste menu items and prices (one per line)…"
                className="w-full rounded-[4px] border border-[#1C1917] bg-[#F6F3EC] p-3 text-xs font-mono focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <span className="mono-num text-[11px] text-[#6B645C]">
              {scanSource
                ? `LAST EXTRACTION SOURCE: ${scanSource.toUpperCase()}`
                : "USES GEMINI 2.5 FLASH WHEN GEMINI_API_KEY IS SET"}
            </span>
            <button
              type="button"
              disabled={scanning}
              onClick={handleScan}
              className="stamp-btn inline-flex items-center gap-2 bg-[#C84B31] text-[#FCFBF7] px-5 py-2.5 text-xs font-semibold disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              <span>{scanning ? "SCANNING WITH GEMINI…" : "EXTRACT STRUCTURED MENU"}</span>
            </button>
          </div>
          {scanError && (
            <p className="mt-3 text-xs font-semibold text-[#C84B31]">{scanError}</p>
          )}
        </section>

        {/* Verify & Stamp Vendor Table */}
        {dishes.length > 0 && (
          <section className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-bold">
                  Verify & Stamp Catalog ({dishes.length} Extracted)
                </h2>
                <p className="text-xs text-[#6B645C]">
                  1-tap FSSAI veg/non-veg verification and 86’d toggle before publishing.
                </p>
              </div>
              <button
                type="button"
                disabled={publishing}
                onClick={handlePublish}
                className="stamp-btn inline-flex items-center gap-2 bg-[#2D5A43] text-[#FCFBF7] px-5 py-2.5 text-xs font-semibold"
              >
                <ScanLine className="h-4 w-4" />
                <span>
                  {publishing
                    ? "PUBLISHING…"
                    : "STAMP & PUBLISH TO LIVE STALL"}
                </span>
              </button>
            </div>

            {publishedMsg && (
              <div className="rounded-[4px] border border-[#2D5A43] bg-[#F6F3EC] p-3 flex items-center justify-between text-xs text-[#2D5A43] font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" />
                  {publishedMsg}
                </span>
                <Link
                  href={`/portal/${encodeURIComponent(shopId)}/settings`}
                  className="underline mono-num"
                >
                  MANAGE STALL MENU →
                </Link>
              </div>
            )}

            <div className="md:hidden space-y-3">
              {dishes.map((dish, idx) => (
                <div
                  key={idx}
                  className="border border-[#1C1917] bg-[#FFFFFF] rounded-[4px] p-4 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => updateDish(idx, { isVeg: !dish.isVeg })}
                      className="min-h-[38px] inline-flex items-center gap-2 rounded-[4px] border border-[#1C1917] bg-[#F6F3EC] px-2.5 py-1"
                    >
                      <DietMark isVeg={dish.isVeg} size="sm" showLabel={true} />
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateDish(idx, {
                            isJainAvailable: !dish.isJainAvailable,
                          })
                        }
                        className={`min-h-[38px] mono-num px-2.5 py-1 rounded-[4px] border ${
                          dish.isJainAvailable
                            ? "border-[#2D5A43] text-[#2D5A43] bg-[#F6F3EC]"
                            : "border-[#D6CFC2] text-[#9C9488]"
                        }`}
                      >
                        {dish.isJainAvailable ? "JAIN" : "NO JAIN"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateDish(idx, { isAvailable: !dish.isAvailable })
                        }
                        className={`min-h-[38px] mono-num px-2.5 py-1 rounded-[4px] border font-semibold ${
                          dish.isAvailable
                            ? "border-[#2D5A43] text-[#2D5A43]"
                            : "border-[#C84B31] bg-[#C84B31] text-[#FCFBF7]"
                        }`}
                      >
                        {dish.isAvailable ? "LIVE" : "86’D"}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={dish.name}
                      onChange={(e) => updateDish(idx, { name: e.target.value })}
                      placeholder="Dish name"
                      className="min-h-[40px] w-full rounded-[4px] border border-[#D6CFC2] bg-[#FCFBF7] px-2.5 py-1.5 font-medium"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={dish.category}
                        onChange={(e) =>
                          updateDish(idx, { category: e.target.value })
                        }
                        placeholder="Category"
                        className="col-span-1 min-h-[40px] rounded-[4px] border border-[#D6CFC2] bg-[#FCFBF7] px-2 py-1 mono-num"
                      />
                      <input
                        type="number"
                        value={dish.price}
                        onChange={(e) =>
                          updateDish(idx, { price: Number(e.target.value) || 0 })
                        }
                        placeholder="₹ Price"
                        className="min-h-[40px] rounded-[4px] border border-[#D6CFC2] bg-[#FCFBF7] px-2 py-1 mono-num font-bold"
                      />
                      <input
                        type="number"
                        value={dish.estimatedPrepMinutes}
                        onChange={(e) =>
                          updateDish(idx, {
                            estimatedPrepMinutes: Number(e.target.value) || 5,
                          })
                        }
                        placeholder="Prep m"
                        className="min-h-[40px] rounded-[4px] border border-[#D6CFC2] bg-[#FCFBF7] px-2 py-1 mono-num"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto border border-[#D6CFC2] rounded-[4px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F6F3EC] border-b border-[#1C1917] mono-num text-[11px] uppercase text-[#6B645C]">
                    <th className="p-3">FSSAI Veg/Non-Veg</th>
                    <th className="p-3">Dish Name</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Price (₹)</th>
                    <th className="p-3">Prep (m)</th>
                    <th className="p-3">Jain</th>
                    <th className="p-3">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6CFC2]">
                  {dishes.map((dish, idx) => (
                    <tr key={idx}>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => updateDish(idx, { isVeg: !dish.isVeg })}
                          className="inline-flex items-center gap-2 rounded-[4px] border border-[#1C1917] bg-[#F6F3EC] px-2.5 py-1"
                        >
                          <DietMark isVeg={dish.isVeg} size="sm" showLabel={true} />
                        </button>
                      </td>
                      <td className="p-3">
                        <input
                          type="text"
                          value={dish.name}
                          onChange={(e) => updateDish(idx, { name: e.target.value })}
                          className="w-full rounded-[4px] border border-[#D6CFC2] bg-[#FCFBF7] px-2 py-1 font-medium"
                        />
                      </td>
                      <td className="p-3">
                        <input
                          type="text"
                          value={dish.category}
                          onChange={(e) =>
                            updateDish(idx, { category: e.target.value })
                          }
                          className="w-28 rounded-[4px] border border-[#D6CFC2] bg-[#FCFBF7] px-2 py-1 mono-num"
                        />
                      </td>
                      <td className="p-3">
                        <input
                          type="number"
                          value={dish.price}
                          onChange={(e) =>
                            updateDish(idx, { price: Number(e.target.value) || 0 })
                          }
                          className="w-20 rounded-[4px] border border-[#D6CFC2] bg-[#FCFBF7] px-2 py-1 mono-num font-bold"
                        />
                      </td>
                      <td className="p-3">
                        <input
                          type="number"
                          value={dish.estimatedPrepMinutes}
                          onChange={(e) =>
                            updateDish(idx, {
                              estimatedPrepMinutes: Number(e.target.value) || 5,
                            })
                          }
                          className="w-16 rounded-[4px] border border-[#D6CFC2] bg-[#FCFBF7] px-2 py-1 mono-num"
                        />
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() =>
                            updateDish(idx, {
                              isJainAvailable: !dish.isJainAvailable,
                            })
                          }
                          className={`mono-num px-2 py-1 rounded-[4px] border ${
                            dish.isJainAvailable
                              ? "border-[#2D5A43] text-[#2D5A43] bg-[#F6F3EC]"
                              : "border-[#D6CFC2] text-[#9C9488]"
                          }`}
                        >
                          {dish.isJainAvailable ? "JAIN" : "NO"}
                        </button>
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() =>
                            updateDish(idx, { isAvailable: !dish.isAvailable })
                          }
                          className={`mono-num px-2 py-1 rounded-[4px] border font-semibold ${
                            dish.isAvailable
                              ? "border-[#2D5A43] text-[#2D5A43]"
                              : "border-[#C84B31] bg-[#C84B31] text-[#FCFBF7]"
                          }`}
                        >
                          {dish.isAvailable ? "LIVE" : "86’D"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
