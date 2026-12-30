import React from "react";
import Link from "next/link";
import { QrCode, ShoppingBag, Tv, UtensilsCrossed } from "lucide-react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { LiveTicketWidget } from "@/components/LiveTicketWidget";
import { TableNumberInput } from "@/components/TableNumberInput";
import { ThumbDock } from "@/components/ThumbDock";
import { DEFAULT_PARK_ID } from "@/lib/seed";
import { getFoodPark, listShops } from "@/lib/data-service";
import { signTableToken } from "@/lib/table-session";

export const dynamic = "force-dynamic";

export default async function BroadsheetHomePage() {
  const [sampleSignedToken, shops, park] = await Promise.all([
    Promise.resolve(signTableToken(DEFAULT_PARK_ID, "TBL-08")),
    listShops(DEFAULT_PARK_ID, true),
    getFoodPark(DEFAULT_PARK_ID, true),
  ]);

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1E1B18] pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:pb-24">
      <BroadsheetHeader />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-5 sm:py-12">
        {/* Asymmetric 12-Col Broadsheet Landing */}
        <section className="grid grid-cols-1 lg:grid-cols-12 border border-[#1C1917] bg-[#FCFBF7] rounded-[4px]">
          <div className="lg:col-span-7 p-5 sm:p-10 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-4 sm:mb-5">
                <span className="mono-num text-[11px] font-semibold uppercase tracking-widest border border-[#1C1917] px-2 py-0.5 rounded-[4px] bg-[#F6F3EC]">
                  EDITION 01 · BAZAAR BROADSHEET
                </span>
                <span className="mono-num text-[11px] uppercase tracking-wider text-[#2D5A43] font-medium">
                  {shops.length} ACTIVE {shops.length === 1 ? "STALL" : "STALLS"} · IND-100FT
                </span>
              </div>

              <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06] text-[#1C1917]">
                One Table, Every Kitchen.
              </h1>

              <p className="mt-4 max-w-xl text-base sm:text-lg text-[#44403C] leading-relaxed">
                Sit once at your shared food-park table. Combine dishes from multiple
                independent park kitchens into a single checkout—dispatched atomically
                as Kitchen Order Tickets with live table-side ready alerts.
              </p>

              <div className="mt-8 pt-6 border-t border-[#D6CFC2]">
                <p className="mono-num text-xs font-semibold uppercase tracking-wider text-[#1C1917] mb-3">
                  01 / CHANGE OR BIND YOUR TABLE NUMBER
                </p>
                <TableNumberInput defaultTable="08" />
                <div className="mt-3">
                  <Link
                    href={`/menu?park=${DEFAULT_PARK_ID}&table=08&token=${encodeURIComponent(
                      sampleSignedToken
                    )}`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2D5A43] hover:underline mono-num"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>OPEN VERIFIED TABLE QR SESSION (TBL-08) →</span>
                  </Link>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-[#D6CFC2] grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Link
                href="/menu?table=08"
                className="broadsheet-card p-3 flex items-center justify-between group"
              >
                <div>
                  <div className="mono-num text-[10px] uppercase tracking-wider text-[#6B645C]">
                    EXPLORE MENU
                  </div>
                  <div className="text-sm font-semibold text-[#1C1917]">
                    Today’s Kitchens
                  </div>
                </div>
                <UtensilsCrossed className="h-4 w-4 text-[#C84B31]" />
              </Link>

              <Link
                href="/dashboard"
                className="broadsheet-card p-3 flex items-center justify-between group"
              >
                <div>
                  <div className="mono-num text-[10px] uppercase tracking-wider text-[#6B645C]">
                    MY ACCOUNT
                  </div>
                  <div className="text-sm font-semibold text-[#1C1917]">
                    Orders &amp; Loyalty
                  </div>
                </div>
                <ShoppingBag className="h-4 w-4 text-[#2D5A43]" />
              </Link>

              {park.tvBoardEnabled !== false && (
                <Link
                  href="/park/park-indiranagar-01/board"
                  className="broadsheet-card p-3 flex items-center justify-between group"
                >
                  <div>
                    <div className="mono-num text-[10px] uppercase tracking-wider text-[#6B645C]">
                      HALL DISPLAY
                    </div>
                    <div className="text-sm font-semibold text-[#1C1917]">
                      TV Token Board
                    </div>
                  </div>
                  <Tv className="h-4 w-4 text-[#C98A1C]" />
                </Link>
              )}
            </div>
          </div>

          <LiveTicketWidget />
        </section>
      </main>
      <ThumbDock />
    </div>
  );
}
