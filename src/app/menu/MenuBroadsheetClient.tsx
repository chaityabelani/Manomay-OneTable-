"use client";

import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import {
  Clock,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { searchFoodCourt } from "@/app/actions/search";
import { DietMark } from "@/components/DietMark";
import { FoodThumbnail } from "@/components/FoodThumbnail";
import { ThumbDock } from "@/components/ThumbDock";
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
  "veg",
  "quick under 8m",
  "specials",
  "snacks",
];

interface DishCardProps {
  product: ProductDTO;
  shop: ShopDTO;
  qty: number;
  lineKey?: string;
  index: number;
  onAdd: (product: ProductDTO, shop: ShopDTO) => void;
  onDecrease: (lineKey: string) => void;
}

const DishCard = memo(function DishCard({
  product,
  shop,
  qty,
  lineKey,
  index,
  onAdd,
  onDecrease,
}: DishCardProps) {
  return (
    <article
      style={{ animationDelay: `${Math.min(index, 6) * 24}ms` }}
      className="broadsheet-card anim-sizzle-in p-5 flex flex-col justify-between gap-4"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="mono-num text-[11px] font-medium text-[#6B645C]">
            {shop.stallNumber} · {shop.name}
          </span>
          <span className="mono-num inline-flex items-center gap-1 text-[11px] text-[#6B645C]">
            <Clock className="h-3 w-3" />
            {product.estimatedPrepMinutes + shop.rushMinutesOffset}m
          </span>
        </div>

        <div className="mt-2.5 flex items-start gap-3">
          <FoodThumbnail
            productId={product.id}
            imageUrl={product.imageUrl}
            alt={product.name}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-2">
              <div className="pt-1">
                <DietMark isVeg={product.isVeg} />
              </div>
              <h3 className="font-serif text-xl font-bold leading-snug text-[#1E1B18]">
                {product.name}
              </h3>
            </div>
            <p className="mt-1.5 text-xs text-[#6B645C] leading-relaxed">
              {product.description}
            </p>
          </div>
        </div>
      </div>

      <div className="pt-3 ticket-tear flex items-center justify-between gap-3">
        <div>
          <span className="mono-num text-lg font-bold text-[#1E1B18]">
            ₹{product.price}
          </span>
          {product.isJainAvailable && (
            <span className="ml-2 mono-num text-[10px] text-[#2D5A43] font-medium">
              Jain
            </span>
          )}
        </div>

        {qty === 0 ? (
          <button
            type="button"
            onClick={() => onAdd(product, shop)}
            aria-label={`Add ${product.name} to tray`}
            className="min-h-[48px] min-w-[48px] stamp-btn bg-[#FFFFFF] hover:bg-[#C84B31] hover:text-[#FFFFFF] px-4 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#1E1B18]"
          >
            <Plus className="h-4 w-4" />
            <span>Add</span>
          </button>
        ) : (
          <div className="min-h-[48px] inline-flex items-center rounded-[4px] border border-[#1E1B18] bg-[#1E1B18] text-[#FAF8F4]">
            <button
              type="button"
              onClick={() => lineKey && onDecrease(lineKey)}
              aria-label={`Remove one ${product.name}`}
              className="h-12 w-11 flex items-center justify-center hover:bg-[#2C2824]"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="mono-num px-2 text-sm font-bold">{qty}</span>
            <button
              type="button"
              onClick={() => onAdd(product, shop)}
              aria-label={`Add one more ${product.name}`}
              className="h-12 w-11 flex items-center justify-center hover:bg-[#2C2824]"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </article>
  );
});

export function MenuBroadsheetClient({
  park,
  shops,
  initialProducts,
  initialSession,
}: MenuBroadsheetClientProps) {
  // Granular Zustand selectors prevent unrelated re-renders
  const items = useCartStore((s) => s.items);
  const activeDinerName = useCartStore((s) => s.activeDinerName);
  const setTableContext = useCartStore((s) => s.setTableContext);
  const setActiveDinerName = useCartStore((s) => s.setActiveDinerName);
  const addItem = useCartStore((s) => s.addItem);
  const updateQuantity = useCartStore((s) => s.updateQuantity);

  const [mounted, setMounted] = useState(false);
  const [vegFilter, setVegFilter] = useState<"all" | "veg" | "non-veg">("all");
  const [categoryTab, setCategoryTab] = useState("all");
  const [query, setQuery] = useState("");
  const [searchSheetOpen, setSearchSheetOpen] = useState(false);
  const [tabSheetOpen, setTabSheetOpen] = useState(false);
  const [sizzleKey, setSizzleKey] = useState(0);

  const categoryTabs = useMemo(() => {
    const seen = new Map<string, string>();
    for (const p of initialProducts) {
      const clean = p.category?.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) seen.set(key, clean);
    }
    return [
      { id: "all", label: "All Plates", hot: false },
      ...Array.from(seen.entries()).map(([id, label]) => ({
        id,
        label,
        hot: false,
      })),
    ];
  }, [initialProducts]);

  const [filteredItems, setFilteredItems] = useState<
    Array<{ product: ProductDTO; shop: ShopDTO }>
  >(() => {
    const shopMap = new Map(shops.map((s) => [s.id, s]));
    return initialProducts.map((p) => ({
      product: p,
      shop:
        shopMap.get(p.shopId) ?? {
          id: p.shopId,
          parkId: p.parkId,
          slug: p.shopId,
          stallNumber: "STALL",
          name: "Park Kitchen",
          cuisine: p.category || "Fresh Kitchen",
          tagline: "",
          isVegOnly: p.isVeg,
          isOpen: true,
          rushMinutesOffset: 0,
          rating: 4.8,
          commissionPct: 8,
        },
    }));
  });
  const [isSearching, startTransition] = useTransition();
  const [tabItemsCount, setTabItemsCount] = useState(
    initialSession.sharedTab.length
  );
  const [syncToSharedTab, setSyncToSharedTab] = useState(false);

  const searchSeqRef = useRef(0);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setMounted(true);
    setTableContext({
      parkId: initialSession.parkId,
      tableNumber: initialSession.tableNumber,
      sessionId: initialSession.id,
      verified: initialSession.verified,
    });
  }, [initialSession, setTableContext]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const runSearch = useCallback(
    (nextQuery: string, nextVeg: "all" | "veg" | "non-veg") => {
      const seq = ++searchSeqRef.current;
      startTransition(async () => {
        const res = await searchFoodCourt({
          query: nextQuery,
          vegFilter: nextVeg,
          parkId: park.id,
        });
        if (seq !== searchSeqRef.current) return;
        setFilteredItems(res);
        setSizzleKey((k) => k + 1);
      });
    },
    [park.id]
  );

  const handleQueryChange = (nextVal: string) => {
    setQuery(nextVal);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      runSearch(nextVal, vegFilter);
    }, 250);
  };

  const handleVegToggle = () => {
    const next = vegFilter === "veg" ? "all" : "veg";
    setVegFilter(next);
    runSearch(query, next);
  };

  const visibleItems = useMemo(() => {
    if (categoryTab === "all") return filteredItems;
    return filteredItems.filter(
      ({ product }) => product.category?.trim().toLowerCase() === categoryTab
    );
  }, [filteredItems, categoryTab]);

  const qtyByProduct = useMemo(() => {
    const map = new Map<string, { qty: number; lineKey: string }>();
    if (!mounted) return map;
    for (const item of items) {
      const existing = map.get(item.productId);
      if (existing) {
        existing.qty += item.quantity;
      } else {
        map.set(item.productId, { qty: item.quantity, lineKey: item.lineKey });
      }
    }
    return map;
  }, [items, mounted]);

  const handleAdd = useCallback(
    async (product: ProductDTO, shop: ShopDTO) => {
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
            setTabItemsCount((prev) => data.session?.sharedTab?.length ?? prev + 1);
          }
        } catch {
          // Local cart update already applied
        }
      }
    },
    [addItem, activeDinerName, syncToSharedTab, park.id, initialSession.tableNumber]
  );

  const handleDecrease = useCallback(
    (lineKey: string) => {
      updateQuantity(lineKey, -1);
    },
    [updateQuantity]
  );

  return (
    <div className="space-y-8 pb-44">
      {/* Quiet Observational Top Header */}
      <section className="flex flex-wrap items-end justify-between gap-4 border-b border-[#EAE4DA] pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="mono-num text-[11px] font-semibold bg-[#1E1B18] text-[#FAF8F4] px-2 py-0.5 rounded-[4px]">
              {initialSession.tableNumber}
            </span>
            {initialSession.verified ? (
              <span className="mono-num inline-flex items-center gap-1 text-[11px] font-medium text-[#2D5A43]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified Table QR
              </span>
            ) : (
              <span className="mono-num text-[11px] text-[#6B645C]">
                {park.name}
              </span>
            )}
          </div>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-bold text-[#1E1B18] tracking-tight">
            Today’s Kitchens
          </h1>
          <p className="mt-1 text-sm text-[#6B645C]">
            One tray across {shops.length} active counters. Tap + to add directly.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setTabSheetOpen(true)}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-[4px] border border-[#EAE4DA] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#1E1B18] hover:border-[#1E1B18]"
        >
          <Users className="h-3.5 w-3.5 text-[#C84B31]" />
          <span>
            {activeDinerName}
            {syncToSharedTab ? ` · Tab (${tabItemsCount})` : ""}
          </span>
        </button>
      </section>

      {/* Active Stalls Strip */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="mono-num text-[11px] font-semibold uppercase tracking-widest text-[#6B645C]">
            COUNTERS ({shops.length})
          </h2>
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                runSearch("", vegFilter);
              }}
              className="mono-num text-xs font-semibold text-[#C84B31] underline"
            >
              Clear “{query}”
            </button>
          )}
        </div>

        {shops.length === 0 ? (
          <div className="broadsheet-card p-5 text-xs text-[#6B645C] flex flex-wrap items-center justify-between gap-3">
            <span>
              No vendor counters have opened yet. Vendors can register a new stall to publish their kitchen.
            </span>
            <Link
              href="/signup/vendor"
              className="mono-num font-semibold text-[#C84B31] hover:underline"
            >
              Open a Vendor Stall →
            </Link>
          </div>
        ) : (
          <div className="flex md:grid md:grid-cols-3 lg:grid-cols-5 gap-3 overflow-x-auto no-scrollbar pb-1">
            {shops.map((shop) => (
              <Link
                key={shop.id}
                href={`/vendors/${encodeURIComponent(shop.slug || shop.id)}`}
                className="broadsheet-card min-w-[210px] md:min-w-0 p-4 flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="mono-num text-[10px] font-semibold uppercase tracking-wider text-[#C84B31]">
                      {shop.stallNumber}
                    </span>
                    <DietMark isVeg={shop.isVegOnly} size="sm" />
                  </div>
                  <h3 className="mt-1.5 font-serif text-lg font-bold text-[#1E1B18] group-hover:text-[#C84B31] transition-colors">
                    {shop.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#6B645C] line-clamp-1">
                    {shop.cuisine}
                  </p>
                </div>
                <div className="mt-3 pt-2 ticket-tear flex items-center justify-between mono-num text-[11px] text-[#6B645C]">
                  <span>★ {shop.rating.toFixed(1)}</span>
                  <span className="text-[#1E1B18] font-medium">Counter →</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Content-First Dish Gallery */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="mono-num text-[11px] font-semibold uppercase tracking-widest text-[#6B645C]">
            PLATES ({visibleItems.length})
          </h2>
          {isSearching && (
            <span className="mono-num text-xs text-[#C84B31]">Updating…</span>
          )}
        </div>

        {visibleItems.length === 0 ? (
          <div className="broadsheet-card p-10 text-center">
            <p className="font-serif text-lg font-semibold text-[#1E1B18]">
              {initialProducts.length === 0
                ? "No dishes have been added to the menu yet."
                : "Nothing matched that filter."}
            </p>
            {initialProducts.length === 0 ? (
              <p className="mt-2 text-xs text-[#6B645C]">
                Once a vendor adds dishes inside their Vendor Portal, they will appear here live.
              </p>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setCategoryTab("all");
                  setVegFilter("all");
                  setQuery("");
                  runSearch("", "all");
                }}
                className="stamp-btn mt-4 min-h-[48px] bg-[#C84B31] text-[#FFFFFF] px-5 text-xs font-semibold"
              >
                Show All Plates
              </button>
            )}
          </div>
        ) : (
          <div
            key={`${sizzleKey}-${categoryTab}`}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            {visibleItems.map(({ product, shop }, idx) => {
              const entry = qtyByProduct.get(product.id);
              return (
                <DishCard
                  key={product.id}
                  product={product}
                  shop={shop}
                  qty={entry?.qty ?? 0}
                  lineKey={entry?.lineKey}
                  index={idx}
                  onAdd={handleAdd}
                  onDecrease={handleDecrease}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* Thumb-Zone Category & Dietary Rail */}
      <div className="fixed bottom-[64px] inset-x-0 z-30 border-t border-[#EAE4DA] bg-[#FAF8F4]/95 px-3 py-2 sm:px-6">
        <div className="mx-auto max-w-2xl flex items-center gap-2">
          <button
            type="button"
            onClick={handleVegToggle}
            className={`min-h-[40px] shrink-0 rounded-[4px] border px-2.5 inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
              vegFilter === "veg"
                ? "border-[#2D5A43] bg-[#2D5A43] text-[#FAF8F4]"
                : "border-[#EAE4DA] bg-[#FFFFFF] text-[#1E1B18]"
            }`}
          >
            <DietMark isVeg={true} size="sm" />
            <span>Veg</span>
          </button>

          <div className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {categoryTabs.map((cat) => {
              const active = categoryTab === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCategoryTab(cat.id);
                    setSizzleKey((k) => k + 1);
                  }}
                  className={`relative min-h-[40px] shrink-0 rounded-[4px] border px-3 text-xs font-medium transition-colors ${
                    active
                      ? "border-[#1E1B18] bg-[#1E1B18] text-[#FAF8F4]"
                      : "border-[#EAE4DA] bg-[#FFFFFF] text-[#1E1B18]"
                  }`}
                >
                  {active && cat.hot && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 flex gap-1"
                    >
                      <span className="h-2.5 w-0.5 rounded-full bg-[#C84B31] anim-steam-wisp" />
                      <span
                        className="h-3 w-0.5 rounded-full bg-[#C98A1C] anim-steam-wisp"
                        style={{ animationDelay: "0.45s" }}
                      />
                    </span>
                  )}
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom 50% Thumb-Sheet: Debounced Intent Search */}
      {searchSheetOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1E1B18]/40 flex items-end justify-center"
          onClick={() => setSearchSheetOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-t-[4px] border-t border-x border-[#1E1B18] bg-[#FAF8F4] p-5 pb-8 space-y-4 anim-sizzle-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="mono-num text-xs font-semibold uppercase tracking-widest text-[#1E1B18]">
                FIND BY CRAVING OR BUDGET
              </span>
              <button
                type="button"
                onClick={() => setSearchSheetOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-[4px] border border-[#EAE4DA] bg-[#FFFFFF]"
                aria-label="Close search"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-[48px] flex items-center gap-2 rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-3">
              <Search className="h-4 w-4 text-[#6B645C] shrink-0" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                placeholder='e.g. "spicy veg under ₹150" or "jain chaat"'
                className="w-full bg-transparent text-sm text-[#1E1B18] placeholder:text-[#9C9488] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="mono-num inline-flex items-center gap-1 text-[11px] text-[#6B645C] w-full">
                <Sparkles className="h-3 w-3 text-[#C98A1C]" />
                Quick Cravings:
              </span>
              {INTENT_PROMPTS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setQuery(preset);
                    runSearch(preset, vegFilter);
                    setSearchSheetOpen(false);
                  }}
                  className="min-h-[40px] mono-num text-xs px-3 rounded-[4px] border border-[#EAE4DA] bg-[#FFFFFF] hover:border-[#1E1B18]"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bottom 45% Thumb-Sheet: Shared Table Tab */}
      {tabSheetOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1E1B18]/40 flex items-end justify-center"
          onClick={() => setTabSheetOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-t-[4px] border-t border-x border-[#1E1B18] bg-[#FAF8F4] p-5 pb-8 space-y-4 anim-sizzle-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="mono-num text-xs font-semibold uppercase tracking-widest">
                SHARED TABLE TAB · {initialSession.tableNumber}
              </span>
              <button
                type="button"
                onClick={() => setTabSheetOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-[4px] border border-[#EAE4DA] bg-[#FFFFFF]"
                aria-label="Close shared tab sheet"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-[#6B645C]">
              Tag dishes with your name so friends scanning the same table QR can
              combine or split the bill at checkout.
            </p>

            <input
              type="text"
              value={activeDinerName}
              onChange={(e) => setActiveDinerName(e.target.value)}
              placeholder="Your name (e.g. Host)"
              className="min-h-[48px] w-full rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-3 text-sm font-medium focus:outline-none"
            />

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setSyncToSharedTab((v) => !v)}
                className={`min-h-[48px] flex-1 rounded-[4px] border px-3 text-xs font-semibold ${
                  syncToSharedTab
                    ? "border-[#2D5A43] bg-[#2D5A43] text-[#FAF8F4]"
                    : "border-[#EAE4DA] bg-[#FFFFFF] text-[#1E1B18]"
                }`}
              >
                {syncToSharedTab
                  ? `Shared Tab Sync ON (${tabItemsCount})`
                  : "Sync New Adds to Tablemates"}
              </button>
              <button
                type="button"
                onClick={() => setTabSheetOpen(false)}
                className="min-h-[48px] stamp-btn bg-[#C84B31] text-[#FFFFFF] px-5 text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      <ThumbDock onSearchClick={() => setSearchSheetOpen(true)} />
    </div>
  );
}
