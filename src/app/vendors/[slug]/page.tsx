import React, { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Clock,
  ShieldCheck,
  Star,
  Store,
  Utensils,
} from "lucide-react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { DietMark } from "@/components/DietMark";
import { ProductGrid } from "@/app/shop/[shopId]/ProductGrid";
import { VendorInquiryForm } from "@/app/vendors/[slug]/VendorInquiryForm";
import { getVendorProfileBySlug } from "@/lib/data-service";

export const dynamic = "force-dynamic";

const loadVendorProfile = cache((slug: string) => getVendorProfileBySlug(slug));

interface VendorProfilePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: VendorProfilePageProps): Promise<Metadata> {
  const { slug } = await params;
  const profile = await loadVendorProfile(slug);

  if (!profile) {
    return {
      title: "Vendor Not Found — Manomay",
      robots: { index: false, follow: false },
    };
  }

  const { shop, products } = profile;
  const title = `${shop.name} (${shop.cuisine}) — Manomay Food Park`;
  const description =
    shop.bio ||
    shop.tagline ||
    `Explore ${products.length} freshly prepared dishes from ${shop.name} at Manomay.`;

  const canonical = `/vendors/${shop.slug || shop.id}`;
  const ogImages = shop.bannerUrl
    ? [{ url: shop.bannerUrl, width: 1200, height: 630, alt: shop.name }]
    : [];

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      type: "website",
      url: canonical,
      images: ogImages,
    },
  };
}

export default async function VendorProfilePage({
  params,
}: VendorProfilePageProps) {
  const { slug } = await params;
  const profile = await loadVendorProfile(slug);

  if (!profile) {
    notFound();
  }

  const { shop, products, reviews } = profile;
  const avgReviewRating =
    reviews.length > 0
      ? (
          reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        ).toFixed(1)
      : shop.rating.toFixed(1);

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1E1B18]">
      <BroadsheetHeader />

      <main className="mx-auto max-w-5xl px-4 sm:px-6 py-5 sm:py-10 space-y-6 sm:space-y-8 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:pb-32">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/vendors"
            className="mono-num inline-flex items-center gap-1.5 text-xs font-medium text-[#6B645C] hover:text-[#1E1B18]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>ALL STALL VENDORS</span>
          </Link>
          <Link
            href={`/menu?park=${encodeURIComponent(shop.parkId)}`}
            className="mono-num text-xs font-semibold text-[#C84B31] hover:underline"
          >
            OPEN FULL PARK MENU →
          </Link>
        </div>

        {/* 1. Hero Area (Banner / Stall Logo / Key Badges) */}
        <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] overflow-hidden">
          <div className="relative min-h-[168px] sm:min-h-[192px] flex flex-col justify-end bg-gradient-to-r from-[#1E1B18] via-[#2C2824] to-[#C84B31]">
            {shop.bannerUrl && (
              <img
                src={shop.bannerUrl}
                alt={`${shop.name} kitchen banner`}
                className="absolute inset-0 h-full w-full object-cover opacity-80"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#1E1B18]/85 via-[#1E1B18]/30 to-transparent" />
            <div className="relative z-10 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-[4px] border-2 border-[#FAF8F4] bg-[#FCFBF7] flex items-center justify-center shrink-0 overflow-hidden">
                  {shop.logoUrl ? (
                    <img
                      src={shop.logoUrl}
                      alt={`${shop.name} logo`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Store className="h-7 w-7 text-[#C84B31]" />
                  )}
                </div>
                <div className="text-[#FAF8F4] min-w-0">
                  <div className="mono-num text-[11px] uppercase tracking-widest text-[#FAF8F4]/85 truncate">
                    {shop.stallNumber} · {shop.cuisine}
                  </div>
                  <h1 className="font-serif text-2xl sm:text-4xl font-bold leading-tight break-words">
                    {shop.name}
                  </h1>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <span className="mono-num inline-flex items-center gap-1 rounded-[4px] bg-[#FAF8F4] text-[#1E1B18] px-2.5 py-1 text-xs font-semibold">
                  <Star className="h-3.5 w-3.5 text-[#C98A1C] fill-[#C98A1C]" />
                  {avgReviewRating}
                </span>
                <span
                  className={`mono-num rounded-[4px] px-2.5 py-1 text-xs font-semibold ${
                    shop.isOpen
                      ? "bg-[#2D5A43] text-[#FAF8F4]"
                      : "bg-[#C84B31] text-[#FAF8F4]"
                  }`}
                >
                  {shop.isOpen ? "OPEN NOW" : "CLOSED"}
                </span>
              </div>
            </div>
          </div>

          {/* 2. About / Bio Strip */}
          <div className="p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE4DA] pb-3">
              <div className="flex items-center gap-3">
                <DietMark
                  variant={shop.isVegOnly ? "veg" : "mixed"}
                  showLabel={true}
                />
                {shop.verificationStatus === "verified" && (
                  <span className="mono-num inline-flex items-center gap-1 text-[11px] font-semibold text-[#2D5A43]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    FSSAI VERIFIED STALL
                  </span>
                )}
              </div>
              {shop.rushMinutesOffset > 0 && (
                <span className="mono-num inline-flex items-center gap-1 text-xs text-[#C98A1C] border border-[#C98A1C] bg-[#FAF8F4] px-2.5 py-1 rounded-[4px]">
                  <Clock className="h-3.5 w-3.5" />
                  RUSH THROTTLE: +{shop.rushMinutesOffset}m ETA
                </span>
              )}
            </div>

            <div>
              <h2 className="mono-num text-[11px] font-semibold uppercase tracking-widest text-[#6B645C]">
                ABOUT THIS KITCHEN
              </h2>
              <p className="mt-1.5 text-sm font-medium text-[#1E1B18]">
                {shop.tagline}
              </p>
              {shop.bio && (
                <p className="mt-2 text-sm text-[#44403C] leading-relaxed">
                  {shop.bio}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* 3. Product / Dish Gallery */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Utensils className="h-4 w-4 text-[#C84B31]" />
            <h2 className="font-serif text-2xl font-bold text-[#1E1B18]">
              Kitchen Menu & Dish Gallery
            </h2>
          </div>
          <ProductGrid shop={shop} products={products} />
        </section>

        {/* 4. Reviews / Testimonials */}
        <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="mono-num text-[11px] font-semibold uppercase tracking-widest text-[#2D5A43]">
                DINER TESTIMONIALS
              </span>
              <h2 className="font-serif text-2xl font-bold text-[#1E1B18]">
                Reviews for {shop.name}
              </h2>
            </div>
            <span className="mono-num text-xs font-semibold text-[#6B645C]">
              {reviews.length} REVIEW{reviews.length === 1 ? "" : "S"}
            </span>
          </div>

          {reviews.length === 0 ? (
            <div className="rounded-[4px] border border-dashed border-[#D6CFC2] bg-[#FAF8F4] p-5 text-xs text-[#6B645C]">
              No diner reviews published for this stall yet. Order a dish and share your review from the User Dashboard.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-[4px] border border-[#EAE4DA] bg-[#FAF8F4] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1E1B18]">
                      {rev.userName}
                    </span>
                    <span className="mono-num inline-flex items-center gap-1 font-semibold text-[#C98A1C]">
                      <Star className="h-3 w-3 fill-[#C98A1C]" />
                      {rev.rating}/5
                    </span>
                  </div>
                  <div className="mono-num text-[10px] uppercase text-[#6B645C]">
                    {rev.productName}
                  </div>
                  {rev.comment && (
                    <p className="text-xs text-[#44403C] leading-relaxed">
                      “{rev.comment}”
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        {/* 5. Lead Generation / Contact Form */}
        <VendorInquiryForm shopId={shop.id} shopName={shop.name} />
      </main>
    </div>
  );
}
