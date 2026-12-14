import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { DietMark } from "@/components/DietMark";
import { ProductGrid } from "@/app/shop/[shopId]/ProductGrid";
import { getShopById, listProducts } from "@/lib/data-service";

export const dynamic = "force-dynamic";

interface ShopPageProps {
  params: Promise<{ shopId: string }>;
}

export default async function ShopPage({ params }: ShopPageProps) {
  const { shopId } = await params;
  const shop = await getShopById(shopId);
  if (!shop) {
    notFound();
  }

  const products = await listProducts({
    shopId: shop.id,
    includeUnavailable: true,
  });

  return (
    <div className="min-h-screen bg-[#F6F3EC] text-[#1C1917]">
      <BroadsheetHeader />
      <main className="mx-auto max-w-5xl px-4 sm:px-6 py-6 sm:py-8">
        <Link
          href="/menu"
          className="mono-num inline-flex items-center gap-1.5 text-xs font-medium text-[#6B645C] hover:text-[#1C1917] mb-4"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>BACK TO ALL STALLS</span>
        </Link>

        <section className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-6 mb-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="mono-num text-xs font-semibold uppercase tracking-widest text-[#C84B31]">
              {shop.stallNumber} · {shop.cuisine}
            </span>
            <DietMark
              isVeg={shop.isVegOnly}
              showLabel={true}
            />
          </div>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-bold text-[#1C1917]">
            {shop.name}
          </h1>
          <p className="mt-2 text-sm text-[#44403C]">{shop.tagline}</p>
          {shop.rushMinutesOffset > 0 && (
            <div className="mt-3 mono-num inline-block text-xs text-[#C98A1C] border border-[#C98A1C] bg-[#F6F3EC] px-2.5 py-1 rounded-[4px]">
              RUSH THROTTLE ACTIVE: +{shop.rushMinutesOffset} MINS ADDED TO PREP ETAS
            </div>
          )}
        </section>

        <ProductGrid shop={shop} products={products} />
      </main>
    </div>
  );
}
