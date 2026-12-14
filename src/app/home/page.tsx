import React from "react";
import Link from "next/link";
import { ArrowUpRight, QrCode, ScanLine, Tv, Utensils } from "lucide-react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { DietMark } from "@/components/DietMark";
import { TableNumberInput } from "@/components/TableNumberInput";
import { ThumbDock } from "@/components/ThumbDock";
import { DEFAULT_PARK_ID } from "@/lib/seed";
import { signTableToken } from "@/lib/table-session";

export const dynamic = "force-dynamic";

export default function BroadsheetHomePage() {
  const sampleSignedToken = signTableToken(DEFAULT_PARK_ID, "TBL-08");

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1E1B18] pb-24">
      <BroadsheetHeader />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-8 sm:py-12">
        {/* Asymmetric 12-Col Broadsheet Landing */}
        <section className="grid grid-cols-1 lg:grid-cols-12 border border-[#1C1917] bg-[#FCFBF7] rounded-[4px]">
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-5">
                <span className="mono-num text-[11px] font-semibold uppercase tracking-widest border border-[#1C1917] px-2 py-0.5 rounded-[4px] bg-[#F6F3EC]">
                  EDITION 01 · BAZAAR BROADSHEET
                </span>
                <span className="mono-num text-[11px] uppercase tracking-wider text-[#2D5A43] font-medium">
                  5 ACTIVE STALLS · IND-100FT
                </span>
              </div>

              <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06] text-[#1C1917]">
                One Table, Every Kitchen.
              </h1>

              <p className="mt-4 max-w-xl text-base sm:text-lg text-[#44403C] leading-relaxed">
                Sit once at your shared food-park table. Combine chaat from Stall 01,
                pav bhaji from Stall 03, and charcoal kebabs from Stall 07 into a
                single checkout—dispatched atomically as independent Kitchen Order
                Tickets with live table-side ready alerts.
              </p>

              <div className="mt-8 pt-6 border-t border-[#D6CFC2]">
                <p className="mono-num text-xs font-semibold uppercase tracking-wider text-[#1C1917] mb-3">
                  01 / BIND YOUR TABLE SESSION (GET /MENU?TABLE=X)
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
                    <span>SIMULATE HMAC-SIGNED QR SCAN FOR TBL-08 →</span>
                  </Link>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-[#D6CFC2] grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Link
                href="/vendor"
                className="broadsheet-card p-3 flex items-center justify-between group"
              >
                <div>
                  <div className="mono-num text-[10px] uppercase tracking-wider text-[#6B645C]">
                    STALL OPS
                  </div>
                  <div className="text-sm font-semibold text-[#1C1917]">
                    Vendor KDS
                  </div>
                </div>
                <Utensils className="h-4 w-4 text-[#C84B31]" />
              </Link>

              <Link
                href="/vendor/scan"
                className="broadsheet-card p-3 flex items-center justify-between group"
              >
                <div>
                  <div className="mono-num text-[10px] uppercase tracking-wider text-[#6B645C]">
                    GEMINI 2.5 FLASH
                  </div>
                  <div className="text-sm font-semibold text-[#1C1917]">
                    AI Menu Scan
                  </div>
                </div>
                <ScanLine className="h-4 w-4 text-[#2D5A43]" />
              </Link>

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
            </div>
          </div>

          <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-[#1C1917] bg-[#F6F3EC] p-6 sm:p-8 flex flex-col justify-between">
            <div className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-5">
              <div className="flex items-center justify-between border-b border-[#1C1917] pb-3">
                <span className="mono-num text-xs font-semibold uppercase tracking-widest">
                  SYSTEM TICKET MODEL
                </span>
                <span className="mono-num text-xs font-semibold bg-[#1C1917] text-[#FCFBF7] px-2 py-0.5 rounded-[4px]">
                  TBL-08
                </span>
              </div>

              <div className="py-4">
                <div className="flex items-center justify-between text-[11px] mono-num uppercase tracking-wider text-[#6B645C]">
                  <span>STALL 03 · SHARMA PAV BHAJI</span>
                  <span className="text-[#2D5A43] font-semibold">READY · EST 09M</span>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <DietMark isVeg={true} />
                    <span className="font-serif text-base font-semibold">
                      Butter Pav Bhaji ×1
                    </span>
                  </div>
                  <span className="mono-num text-sm font-semibold">₹140</span>
                </div>
              </div>

              <div className="ticket-tear py-4">
                <div className="flex items-center justify-between text-[11px] mono-num uppercase tracking-wider text-[#6B645C]">
                  <span>STALL 07 · NIZAM KEBAB HOUSE</span>
                  <span className="text-[#C98A1C] font-semibold">FIRING · EST 12M</span>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <DietMark isVeg={false} />
                    <span className="font-serif text-base font-semibold">
                      Chicken Tikka Roll ×1
                    </span>
                  </div>
                  <span className="mono-num text-sm font-semibold">₹190</span>
                </div>
              </div>

              <div className="border-t border-[#1C1917] pt-3 flex items-center justify-between">
                <span className="mono-num text-xs font-semibold uppercase tracking-wider">
                  1 CHECKOUT → 2 VENDOR ORDERS
                </span>
                <span className="mono-num text-lg font-bold text-[#C84B31]">
                  ₹330
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between text-xs text-[#6B645C]">
              <span className="mono-num">PARENT ORDERGROUP · #MNM-409</span>
              <Link
                href="/confirmation?groupId=grp-mnm-409"
                className="mono-num inline-flex items-center gap-1 font-semibold text-[#1C1917] hover:text-[#C84B31]"
              >
                <span>INSPECT LIVE RECEIPT</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </main>
      <ThumbDock />
    </div>
  );
}
