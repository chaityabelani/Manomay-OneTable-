"use client";

import React, { useMemo, useState } from "react";
import { Clock, Minus, Plus } from "lucide-react";
import { DietMark } from "@/components/DietMark";
import { FoodThumbnail } from "@/components/FoodThumbnail";
import { ThumbDock } from "@/components/ThumbDock";
import { useCartStore } from "@/store/useCartStore";
import type { ProductDTO, ShopDTO } from "@/types/manomay";

interface ProductGridProps {
  shop: ShopDTO;
  products: ProductDTO[];
}

export function ProductGrid({ shop, products }: ProductGridProps) {
  const { items, addItem, updateQuantity, activeDinerName } = useCartStore();
  const [vegOnly, setVegOnly] = useState(false);
  const [selectedModifiers, setSelectedModifiers] = useState<Record<string, string>>({});

  const visible = products.filter((p) => (vegOnly ? p.isVeg : true));

  const qtyByProduct = useMemo(() => {
    const map = new Map<string, { qty: number; lineKey: string }>();
    for (const item of items) {
      const existing = map.get(item.productId);
      if (existing) {
        existing.qty += item.quantity;
      } else {
        map.set(item.productId, { qty: item.quantity, lineKey: item.lineKey });
      }
    }
    return map;
  }, [items]);

  const handleSelectOption = (productId: string, modName: string, option: string) => {
    setSelectedModifiers((prev) => ({
      ...prev,
      [`${productId}::${modName}`]: option,
    }));
  };

  const handleAdd = (product: ProductDTO) => {
    const chosenMods = (product.modifiers || [])
      .map((m) => {
        const val = selectedModifiers[`${product.id}::${m.name}`] || m.options[0];
        return val ? `${m.name}: ${val}` : "";
      })
      .filter(Boolean)
      .join(" · ");

    addItem(product, shop, {
      modifierSummary: chosenMods,
      dinerName: activeDinerName,
    });
  };

  return (
    <div className="space-y-6 pb-28">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE4DA] pb-3">
        <div className="mono-num text-xs text-[#6B645C]">
          SHOWING {visible.length} OF {products.length} PLATES
        </div>
        <button
          type="button"
          onClick={() => setVegOnly((v) => !v)}
          className={`min-h-[44px] mono-num inline-flex items-center gap-1.5 rounded-[4px] border px-3.5 text-xs font-medium ${
            vegOnly
              ? "border-[#2D5A43] bg-[#2D5A43] text-[#FAF8F4]"
              : "border-[#1E1B18] bg-[#FFFFFF] text-[#1E1B18]"
          }`}
        >
          <DietMark isVeg={true} size="sm" />
          <span>VEG ONLY</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visible.map((product, idx) => {
          const is86d = !product.isAvailable;
          const entry = qtyByProduct.get(product.id);
          const qty = entry?.qty ?? 0;

          return (
            <div
              key={product.id}
              style={{ animationDelay: `${Math.min(idx, 5) * 30}ms` }}
              className={`broadsheet-card anim-sizzle-in p-5 flex flex-col justify-between ${
                is86d ? "opacity-60" : ""
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="mono-num text-[11px] uppercase tracking-wider text-[#6B645C]">
                    {product.category}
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
                      <h3 className="font-serif text-xl font-bold text-[#1E1B18]">
                        {product.name}
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-[#6B645C] leading-relaxed">
                      {product.description}
                    </p>
                  </div>
                </div>

                {product.modifiers && product.modifiers.length > 0 && !is86d && (
                  <div className="mt-4 space-y-2 border-t border-[#EAE4DA] pt-3">
                    {product.modifiers.map((mod) => {
                      const activeOpt =
                        selectedModifiers[`${product.id}::${mod.name}`] ||
                        mod.options[0];
                      return (
                        <div key={mod.name} className="flex flex-wrap items-center gap-1.5">
                          <span className="mono-num text-[10px] uppercase tracking-wider text-[#6B645C] mr-1">
                            {mod.name}:
                          </span>
                          {mod.options.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                handleSelectOption(product.id, mod.name, opt)
                              }
                              className={`min-h-[36px] mono-num text-[11px] px-2.5 py-1 rounded-[4px] border ${
                                activeOpt === opt
                                  ? "border-[#1E1B18] bg-[#1E1B18] text-[#FAF8F4]"
                                  : "border-[#EAE4DA] bg-[#FAF8F4] text-[#1E1B18]"
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 ticket-tear flex items-center justify-between">
                <span className="mono-num text-lg font-bold text-[#1E1B18]">
                  ₹{product.price}
                </span>

                {is86d ? (
                  <span className="mono-num text-xs font-semibold uppercase tracking-wider text-[#C84B31] border border-[#C84B31] px-2.5 py-1 rounded-[4px]">
                    86’D · SOLD OUT
                  </span>
                ) : qty === 0 ? (
                  <button
                    type="button"
                    onClick={() => handleAdd(product)}
                    className="min-h-[48px] stamp-btn inline-flex items-center gap-1.5 bg-[#C84B31] text-[#FFFFFF] px-4 text-xs font-semibold"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add</span>
                  </button>
                ) : (
                  <div className="min-h-[48px] inline-flex items-center rounded-[4px] border border-[#1E1B18] bg-[#1E1B18] text-[#FAF8F4]">
                    <button
                      type="button"
                      onClick={() => entry && updateQuantity(entry.lineKey, -1)}
                      aria-label={`Decrease ${product.name}`}
                      className="h-12 w-11 flex items-center justify-center hover:bg-[#2C2824]"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="mono-num px-2 text-sm font-bold">{qty}</span>
                    <button
                      type="button"
                      onClick={() => handleAdd(product)}
                      aria-label={`Increase ${product.name}`}
                      className="h-12 w-11 flex items-center justify-center hover:bg-[#2C2824]"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <ThumbDock />
    </div>
  );
}
