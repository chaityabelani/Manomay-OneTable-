"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, Plus } from "lucide-react";
import { DietMark } from "@/components/DietMark";
import { useCartStore } from "@/store/useCartStore";
import type { ProductDTO, ShopDTO } from "@/types/manomay";

interface ProductGridProps {
  shop: ShopDTO;
  products: ProductDTO[];
}

export function ProductGrid({ shop, products }: ProductGridProps) {
  const { addItem, activeDinerName, getTotalItems, getSubtotal } = useCartStore();
  const [vegOnly, setVegOnly] = useState(false);
  const [selectedModifiers, setSelectedModifiers] = useState<Record<string, string>>({});
  const [addedId, setAddedId] = useState<string | null>(null);

  const visible = products.filter((p) => (vegOnly ? p.isVeg : true));
  const totalItems = getTotalItems();
  const subtotal = getSubtotal();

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
    setAddedId(product.id);
    setTimeout(() => setAddedId(null), 900);
  };

  return (
    <div className="space-y-6 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D6CFC2] pb-3">
        <div className="mono-num text-xs text-[#6B645C]">
          SHOWING {visible.length} OF {products.length} ITEMS
        </div>
        <button
          type="button"
          onClick={() => setVegOnly((v) => !v)}
          className={`mono-num inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-xs font-medium ${
            vegOnly
              ? "border-[#2D5A43] bg-[#2D5A43] text-[#FCFBF7]"
              : "border-[#1C1917] bg-[#FCFBF7] text-[#1C1917]"
          }`}
        >
          <DietMark isVeg={true} size="sm" />
          <span>VEG ONLY FILTER</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visible.map((product) => {
          const is86d = !product.isAvailable;
          return (
            <div
              key={product.id}
              className={`broadsheet-card p-5 flex flex-col justify-between ${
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
                    EST{" "}
                    {String(
                      product.estimatedPrepMinutes + shop.rushMinutesOffset
                    ).padStart(2, "0")}
                    M
                  </span>
                </div>

                <div className="mt-2 flex items-start gap-2.5">
                  <div className="pt-1">
                    <DietMark isVeg={product.isVeg} />
                  </div>
                  <div>
                    <h3 className="font-serif text-xl font-bold text-[#1C1917]">
                      {product.name}
                    </h3>
                    <p className="mt-1 text-xs text-[#44403C] leading-relaxed">
                      {product.description}
                    </p>
                  </div>
                </div>

                {/* Modifiers */}
                {product.modifiers && product.modifiers.length > 0 && !is86d && (
                  <div className="mt-4 space-y-2 border-t border-[#D6CFC2] pt-3">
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
                              className={`mono-num text-[11px] px-2 py-0.5 rounded-[4px] border ${
                                activeOpt === opt
                                  ? "border-[#1C1917] bg-[#1C1917] text-[#FCFBF7]"
                                  : "border-[#D6CFC2] bg-[#F6F3EC] text-[#1C1917]"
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
                <span className="mono-num text-lg font-bold text-[#1C1917]">
                  ₹{product.price}
                </span>

                {is86d ? (
                  <span className="mono-num text-xs font-semibold uppercase tracking-wider text-[#C84B31] border border-[#C84B31] px-2.5 py-1 rounded-[4px]">
                    86’D · SOLD OUT
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleAdd(product)}
                    className={`stamp-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold ${
                      addedId === product.id
                        ? "bg-[#2D5A43] text-[#FCFBF7]"
                        : "bg-[#C84B31] text-[#FCFBF7]"
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>
                      {addedId === product.id ? "ADDED TO TICKET" : "ADD TO TICKET"}
                    </span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {totalItems > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-xl">
          <div className="border border-[#1C1917] bg-[#1C1917] text-[#FCFBF7] rounded-[4px] px-4 py-3 shadow-stamp flex items-center justify-between gap-4">
            <div className="mono-num text-xs font-semibold">
              {totalItems} ITEMS ON TABLE TICKET · ₹{subtotal}
            </div>
            <Link
              href="/cart"
              className="stamp-btn bg-[#C84B31] text-[#FCFBF7] px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
            >
              <span>REVIEW TICKET</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
