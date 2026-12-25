import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Clock, ShieldCheck, Star, Store } from "lucide-react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { DietMark } from "@/components/DietMark";
import { listShops } from "@/lib/data-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Food Park Vendors & Kitchens — Manomay",
  description:
    "Explore individual vendor stalls, signature menus, verified reviews, and catering inquiries across Manomay Food Park.",
};

export default async function VendorsDirectoryPage() {
  const shops = await listShops("all", true);

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1E1B18]">
      <BroadsheetHeader />
      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-10 space-y-6 pb-24">
        <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="mono-num text-[11px] font-semibold uppercase tracking-widest text-[#C84B31]">
              MANOMAY STALL DIRECTORY
            </span>
            <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-bold">
              Every Independent Kitchen
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#6B645C]">
              Visit any vendor’s dedicated profile to read their kitchen story, browse dish photography, check diner testimonials, or send catering inquiries.
            </p>
          </div>
          <Link
            href="/menu"
            className="stamp-btn bg-[#C84B31] text-[#FFFFFF] px-4 py-2.5 text-xs font-semibold"
          >
            Order Across All Stalls →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {shops.map((shop) => {
            const slug = shop.slug || shop.id;
            return (
              <Link
                key={shop.id}
                href={`/vendors/${encodeURIComponent(slug)}`}
                className="broadsheet-card group p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="mono-num text-[11px] font-semibold uppercase tracking-wider text-[#C84B31]">
                      {shop.stallNumber}
                    </span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`mono-num rounded-[4px] px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                          shop.isOpen
                            ? "bg-[#2D5A43] text-[#FAF8F4]"
                            : "bg-[#C84B31] text-[#FFFFFF]"
                        }`}
                      >
                        {shop.isOpen ? "OPEN" : "CLOSED"}
                      </span>
                      <DietMark
                        variant={shop.isVegOnly ? "veg" : "mixed"}
                        size="sm"
                      />
                      <span className="mono-num inline-flex items-center gap-1 text-xs font-semibold">
                        <Star className="h-3.5 w-3.5 text-[#C98A1C] fill-[#C98A1C]" />
                        {shop.rating.toFixed(1)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="h-11 w-11 rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] flex items-center justify-center shrink-0">
                      <Store className="h-5 w-5 text-[#C84B31]" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-serif text-xl font-bold text-[#1E1B18] group-hover:text-[#C84B31] transition-colors">
                        {shop.name}
                      </h2>
                      <div className="mono-num text-[11px] text-[#6B645C]">
                        {shop.cuisine}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-[#44403C] leading-relaxed line-clamp-2">
                    {shop.bio || shop.tagline}
                  </p>
                </div>

                <div className="pt-3 border-t border-dashed border-[#D6CFC2] flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 mono-num text-[11px] text-[#6B645C]">
                    {shop.verificationStatus === "verified" && (
                      <span className="inline-flex items-center gap-1 text-[#2D5A43] font-semibold">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        VERIFIED
                      </span>
                    )}
                    {shop.rushMinutesOffset > 0 && (
                      <span className="inline-flex items-center gap-1 text-[#C98A1C]">
                        <Clock className="h-3 w-3" />+{shop.rushMinutesOffset}m
                      </span>
                    )}
                  </div>
                  <span className="mono-num inline-flex items-center gap-1 font-semibold text-[#1E1B18] group-hover:text-[#C84B31]">
                    <span>Profile</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </main>
    </div>
  );
}
