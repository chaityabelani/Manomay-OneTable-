"use client";

import React, { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { searchFoodCourt } from "@/app/actions/search";
import { DietMark } from "@/components/DietMark";
import { useCartStore } from "@/store/useCartStore";
import type {
  FoodParkDTO,
  ProductDTO,
  ShopDTO,
  TableSessionDTO,
} from "@/types/manomay";

interface MenuBroadsheetClientProps {
  park: FoodParkDTO;
  shops: ShopDTO[];
  initialProducts: ProductDTO[];
  initialSession: TableSessionDTO;
}

const INTENT_PROMPTS = [
  "spicy veg under ₹150",
  "jain chaat",
  "quick under 8m",
  "kebab",
  "chai",
];

export function MenuBroadsheetClient({
  park,
  shops,
  initialProducts,
  initialSession,
}: MenuBroadsheetClientProps) {
  const {
    tableNumber,
    activeDinerName,
    setTableContext,
    setActiveDinerName,
    addItem,
    getTotalItems,
    getSubtotal,
    getItemsByShop,
  } = useCartStore();

  const [mounted, setMounted] = useState(false);
  const [vegFilter, setVegFilter] = useState<"all" | "veg" | "non-veg">("all");
  const [query, setQuery] = useState("");
  const [filteredItems, setFilteredItems] = useState<
    Array<{ product: ProductDTO; shop: ShopDTO }>
  >(() => {
    const shopMap = new Map(shops.map((s) => [s.id, s]));
    return initialProducts
      .map((p) => ({ product: p, shop: shopMap.get(p.shopId)! }))
      .filter((x) => Boolean(x.shop));
  });
  const [isSearching, startTransition] = useTransition();
  const [tabItemsCount, setTabItemsCount] = useState(
    initialSession.sharedTab.length
  );
  const [syncToSharedTab, setSyncToSharedTab] = useState(false);

  useEffect(() => {
    setMounted(true);
    setTableContext({
      parkId: initialSession.parkId,
      tableNumber: initialSession.tableNumber,
      sessionId: initialSession.id,
      verified: initialSession.verified,
    });
  }, [initialSession, setTableContext]);

  const runSearch = (nextQuery: string, nextVeg: "all" | "veg" | "non-veg") => {
    startTransition(async () => {
      const res = await searchFoodCourt({
        query: nextQuery,
        vegFilter: nextVeg,
        parkId: park.id,
      });
      setFilteredItems(res);
    });
  };

  const handleQuerySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(query, vegFilter);
  };

  const handleVegToggle = (mode: "all" | "veg" | "non-veg") => {
    setVegFilter(mode);
    runSearch(query, mode);
  };

  const handleAdd = async (product: ProductDTO, shop: ShopDTO) => {
    addItem(product, shop, { dinerName: activeDinerName });

    if (syncToSharedTab) {
      try {
        const res = await fetch("/api/table-tab", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            parkId: park.id,
            tableNumber: initialSession.tableNumber,
            item: {
              productId: product.id,
              shopId: shop.id,
              shopName: shop.name,
              stallNumber: shop.stallNumber,
              name: product.name,
              price: product.price,
              quantity: 1,
              isVeg: product.isVeg,
              estimatedPrepMinutes: product.estimatedPrepMinutes,
              dinerName: activeDinerName,
            },
          }),
        });
        if (res.ok) {
          const data = await res.json();
          setTabItemsCount(data.session?.sharedTab?.length ?? tabItemsCount + 1);
        }
      } catch {
        // Local cart still succeeds
      }
    }
  };

  const totalItems = mounted ? getTotalItems() : 0;
  const subtotal = mounted ? getSubtotal() : 0;
  const shopGroups = mounted ? getItemsByShop() : [];

  return (
    <div className="space-y-8 pb-24">
      {/* Table Context & Shared Table Tab Banner */}
      <section className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="mono-num text-xs font-semibold bg-[#1C1917] text-[#FCFBF7] px-2.5 py-1 rounded-[4px]">
                {initialSession.tableNumber}
              </span>
              {initialSession.verified ? (
                <span className="mono-num inline-flex items-center gap-1 text-xs font-medium text-[#2D5A43] border border-[#2D5A43] bg-[#F6F3EC] px-2 py-0.5 rounded-[4px]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  HMAC VERIFIED TABLE QR
                </span>
              ) : (
                <span className="mono-num text-xs text-[#C98A1C] border border-[#C98A1C] bg-[#F6F3EC] px-2 py-0.5 rounded-[4px]">
                  MANUAL TABLE ENTRY
                </span>
              )}
              <span className="mono-num text-xs text-[#6B645C]">
                {park.name}
              </span>
            </div>

            <h1 className="mt-3 font-serif text-3xl sm:text-4xl font-bold text-[#1C1917]">
              Bazaar Menu & Active Stalls
            </h1>
            <p className="mt-1 text-sm text-[#44403C]">
              Add dishes across any counter into one unified table ticket.
            </p>
          </div>

          {/* Shared Table Tab Diner Tagging */}
          <div className="border border-[#D6CFC2] bg-[#F6F3EC] rounded-[4px] p-3.5 min-w-[280px]">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="mono-num inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#1C1917]">
                <Users className="h-3.5 w-3.5 text-[#C84B31]" />
                Ordering As (Shared Tab)
              </span>
              <span className="mono-num text-[11px] text-[#6B645C]">
                {tabItemsCount} synced
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={activeDinerName}
                onChange={(e) => setActiveDinerName(e.target.value)}
                placeholder="Your name (e.g. Aarav)"
                className="w-full rounded-[4px] border border-[#1C1917] bg-[#FCFBF7] px-2.5 py-1.5 text-xs font-medium text-[#1C1917] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSyncToSharedTab((v) => !v)}
                className={`mono-num shrink-0 rounded-[4px] border px-2.5 py-1.5 text-[11px] font-medium ${
                  syncToSharedTab
                    ? "border-[#2D5A43] bg-[#2D5A43] text-[#FCFBF7]"
                    : "border-[#D6CFC2] bg-[#FCFBF7] text-[#1C1917]"
                }`}
              >
                {syncToSharedTab ? "TAB SYNC ON" : "LOCAL CART"}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Active Food-Park Stalls Directory */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="mono-num text-xs font-semibold uppercase tracking-widest text-[#6B645C]">
            ACTIVE STALLS ({shops.length})
          </h2>
          <span className="mono-num text-xs text-[#6B645C]">
            CLICK ANY STALL FOR FULL COUNTER MENU
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {shops.map((shop) => (
            <Link
              key={shop.id}
              href={`/shop/${shop.id}?table=${encodeURIComponent(
                initialSession.tableNumber
              )}`}
              className="broadsheet-card p-4 flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="mono-num text-[11px] font-semibold uppercase tracking-wider text-[#C84B31]">
                    {shop.stallNumber}
                  </span>
                  <div className="flex items-center gap-2">
                    <DietMark isVeg={shop.isVegOnly} size="sm" showLabel={shop.isVegOnly} />
                    {shop.rushMinutesOffset > 0 && (
                      <span className="mono-num text-[10px] border border-[#C98A1C] text-[#C98A1C] px-1.5 py-0.5 rounded-[4px]">
                        +{shop.rushMinutesOffset}M RUSH
                      </span>
                    )}
                  </div>
                </div>

                <h3 className="mt-2 font-serif text-xl font-bold text-[#1C1917] group-hover:text-[#C84B31] transition-colors">
                  {shop.name}
                </h3>
                <p className="mt-0.5 mono-num text-[11px] uppercase tracking-wider text-[#6B645C]">
                  {shop.cuisine}
                </p>
                <p className="mt-2 text-xs text-[#44403C] line-clamp-2">
                  {shop.tagline}
                </p>
              </div>

              <div className="mt-4 pt-2.5 ticket-tear flex items-center justify-between text-xs">
                <span className="mono-num text-[#6B645C]">★ {shop.rating.toFixed(1)}</span>
                <span className="mono-num font-semibold text-[#1C1917] group-hover:text-[#C84B31]">
                  OPEN COUNTER →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Intent Search + FSSAI Dietary Bar */}
      <section className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-4 sm:p-5 space-y-3">
        <form onSubmit={handleQuerySubmit} className="flex flex-col md:flex-row gap-3">
          <div className="flex-1 flex items-center gap-2 rounded-[4px] border border-[#1C1917] bg-[#F6F3EC] px-3 py-2">
            <Search className="h-4 w-4 text-[#6B645C] shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                runSearch(e.target.value, vegFilter);
              }}
              placeholder='Try intent search: "spicy veg under ₹150" or "jain chaat"'
              className="w-full bg-transparent text-sm text-[#1C1917] placeholder:text-[#9C9488] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5">
            {(["all", "veg", "non-veg"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => handleVegToggle(mode)}
                className={`mono-num px-3 py-2 rounded-[4px] border text-xs font-medium uppercase tracking-wider transition-colors inline-flex items-center gap-1.5 ${
                  vegFilter === mode
                    ? "border-[#1C1917] bg-[#1C1917] text-[#FCFBF7]"
                    : "border-[#D6CFC2] bg-[#FCFBF7] text-[#1C1917] hover:border-[#1C1917]"
                }`}
              >
                {mode === "veg" && <DietMark isVeg={true} size="sm" />}
                {mode === "non-veg" && <DietMark isVeg={false} size="sm" />}
                <span>{mode === "all" ? "ALL DISHES" : mode}</span>
              </button>
            ))}
          </div>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="mono-num inline-flex items-center gap-1 text-[11px] uppercase tracking-wider text-[#6B645C]">
            <Sparkles className="h-3 w-3 text-[#C98A1C]" />
            Intent Presets:
          </span>
          {INTENT_PROMPTS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setQuery(preset);
                runSearch(preset, vegFilter);
              }}
              className="mono-num text-[11px] px-2 py-0.5 rounded-[4px] border border-[#D6CFC2] bg-[#F6F3EC] hover:border-[#1C1917]"
            >
              {preset}
            </button>
          ))}
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                runSearch("", vegFilter);
              }}
              className="mono-num text-[11px] text-[#C84B31] underline ml-1"
            >
              Clear
            </button>
          )}
        </div>
      </section>

      {/* Unified Dish Grid */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="mono-num text-xs font-semibold uppercase tracking-widest text-[#6B645C]">
            UNIFIED DISH LEDGER ({filteredItems.length})
          </h2>
          {isSearching && (
            <span className="mono-num text-xs text-[#C84B31]">FILTERING…</span>
          )}
        </div>

        {filteredItems.length === 0 ? (
          <div className="broadsheet-card p-8 text-center">
            <p className="font-serif text-lg font-semibold">
              No dishes matched that filter.
            </p>
            <p className="mt-1 text-xs text-[#6B645C]">
              Try clearing your search or switching back to ALL DISHES.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredItems.map(({ product, shop }) => (
              <div
                key={product.id}
                className="broadsheet-card p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="mono-num text-[10px] font-semibold uppercase tracking-wider text-[#6B645C]">
                      {shop.stallNumber} · {shop.name}
                    </span>
                    <span className="mono-num inline-flex items-center gap-1 text-[10px] text-[#6B645C]">
                      <Clock className="h-3 w-3" />
                      EST {String(product.estimatedPrepMinutes + shop.rushMinutesOffset).padStart(2, "0")}M
                    </span>
                  </div>

                  <div className="mt-2 flex items-start gap-2">
                    <div className="pt-1">
                      <DietMark isVeg={product.isVeg} />
                    </div>
                    <div>
                      <h3 className="font-serif text-lg font-bold leading-snug text-[#1C1917]">
                        {product.name}
                      </h3>
                      <p className="mt-1 text-xs text-[#44403C] leading-relaxed">
                        {product.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <span className="mono-num text-[10px] px-1.5 py-0.5 rounded-[4px] border border-[#D6CFC2] bg-[#F6F3EC] text-[#6B645C]">
                      {product.category}
                    </span>
                    {product.isJainAvailable && (
                      <span className="mono-num text-[10px] px-1.5 py-0.5 rounded-[4px] border border-[#2D5A43] text-[#2D5A43] bg-[#F6F3EC]">
                        JAIN AVAIL
                      </span>
                    )}
                    {product.spiceLevel === "spicy" && (
                      <span className="mono-num text-[10px] px-1.5 py-0.5 rounded-[4px] border border-[#C98A1C] text-[#C98A1C] bg-[#F6F3EC]">
                        TEEKHA
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 ticket-tear flex items-center justify-between">
                  <span className="mono-num text-base font-bold text-[#1C1917]">
                    ₹{product.price}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAdd(product, shop)}
                    className="stamp-btn inline-flex items-center gap-1.5 bg-[#FCFBF7] hover:bg-[#C84B31] hover:text-[#FCFBF7] px-3 py-1.5 text-xs font-semibold text-[#1C1917]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>ADD TO TICKET</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sticky Bottom Unified Ticket Bar */}
      {mounted && totalItems > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-2xl">
          <div className="border border-[#1C1917] bg-[#1C1917] text-[#FCFBF7] rounded-[4px] px-4 py-3 shadow-stamp flex items-center justify-between gap-4">
            <div>
              <div className="mono-num text-xs font-semibold">
                {totalItems} ITEM{totalItems > 1 ? "S" : ""} · {shopGroups.length}{" "}
                STALL{shopGroups.length > 1 ? "S" : ""} · {tableNumber}
              </div>
              <div className="mono-num text-[11px] text-[#D6CFC2]">
                Subtotal ₹{subtotal} + GST · Split KOT Ready
              </div>
            </div>
            <Link
              href="/cart"
              className="stamp-btn bg-[#C84B31] text-[#FCFBF7] px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <span>VIEW TICKET</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
