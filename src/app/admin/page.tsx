import React from "react";
import Link from "next/link";
import { Download, QrCode, ShieldCheck, Store } from "lucide-react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { getFoodPark, listOrders, listShops } from "@/lib/data-service";
import { signTableToken } from "@/lib/table-session";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const [park, shops, orders] = await Promise.all([
    getFoodPark(),
    listShops(),
    listOrders(),
  ]);

  const grossGmv = orders.reduce((sum, o) => sum + o.totalAmount, 0);
  const sampleTables = ["TBL-01", "TBL-04", "TBL-08", "TBL-12", "TBL-16", "TBL-20"];

  return (
    <div className="min-h-screen bg-[#F6F3EC] text-[#1C1917]">
      <BroadsheetHeader />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <section className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="mono-num text-[11px] font-semibold uppercase tracking-widest text-[#C84B31]">
                SUPER-ADMIN · PARK OPERATIONS & QR SECURITY
              </span>
              <h1 className="mt-1 font-serif text-3xl font-bold">{park.name}</h1>
              <p className="mt-1 text-xs text-[#6B645C] mono-num">
                {park.address}, {park.city} · GSTIN {park.gstNumber}
              </p>
            </div>

            <a
              href="/api/vendor/export?shopId=all"
              className="stamp-btn inline-flex items-center gap-2 bg-[#1C1917] text-[#FCFBF7] px-4 py-2 text-xs font-semibold"
            >
              <Download className="h-4 w-4" />
              <span>EXPORT FULL PARK SETTLEMENT (.XLSX)</span>
            </a>
          </div>

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 mono-num">
            <div className="rounded-[4px] border border-[#D6CFC2] bg-[#F6F3EC] p-3.5">
              <div className="text-[10px] text-[#6B645C]">ACTIVE STALLS</div>
              <div className="text-2xl font-bold mt-1">{shops.length}</div>
            </div>
            <div className="rounded-[4px] border border-[#D6CFC2] bg-[#F6F3EC] p-3.5">
              <div className="text-[10px] text-[#6B645C]">DISPATCHED KOTS</div>
              <div className="text-2xl font-bold mt-1">{orders.length}</div>
            </div>
            <div className="rounded-[4px] border border-[#D6CFC2] bg-[#F6F3EC] p-3.5">
              <div className="text-[10px] text-[#6B645C]">GROSS GMV</div>
              <div className="text-2xl font-bold text-[#C84B31] mt-1">
                ₹{grossGmv}
              </div>
            </div>
            <div className="rounded-[4px] border border-[#D6CFC2] bg-[#F6F3EC] p-3.5">
              <div className="text-[10px] text-[#6B645C]">PLATFORM FEE</div>
              <div className="text-2xl font-bold text-[#2D5A43] mt-1">
                {park.platformFeePct}%
              </div>
            </div>
          </div>
        </section>

        {/* Signed TableSession QR Token Links */}
        <section className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-6">
          <div className="flex items-center gap-2 mb-3">
            <ShieldCheck className="h-4 w-4 text-[#2D5A43]" />
            <h2 className="mono-num text-xs font-semibold uppercase tracking-widest">
              HMAC-SIGNED TABLE QR LINKS (ANTI-SPOOFING SESSIONS)
            </h2>
          </div>
          <p className="text-xs text-[#44403C] mb-4">
            Each physical table tent carries a 6-hour HMAC-SHA256 signed URL so
            diners cannot spoof table numbers via free-text URL edits.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {sampleTables.map((tbl) => {
              const token = signTableToken(park.id, tbl);
              const href = `/menu?park=${park.id}&table=${tbl}&token=${encodeURIComponent(
                token
              )}`;
              return (
                <div
                  key={tbl}
                  className="rounded-[4px] border border-[#D6CFC2] bg-[#F6F3EC] p-3.5 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="mono-num text-sm font-bold">{tbl}</div>
                    <div className="mono-num text-[10px] text-[#6B645C] truncate max-w-[160px]">
                      SIG: {token.split(".")[3]}
                    </div>
                  </div>
                  <Link
                    href={href}
                    className="stamp-btn inline-flex items-center gap-1 bg-[#FCFBF7] px-2.5 py-1.5 text-[11px] font-semibold"
                  >
                    <QrCode className="h-3.5 w-3.5 text-[#2D5A43]" />
                    <span>OPEN QR</span>
                  </Link>
                </div>
              );
            })}
          </div>
        </section>

        {/* Stall Settlement Ledger */}
        <section className="border border-[#1C1917] bg-[#FCFBF7] rounded-[4px] p-6">
          <div className="flex items-center gap-2 mb-4">
            <Store className="h-4 w-4 text-[#C84B31]" />
            <h2 className="mono-num text-xs font-semibold uppercase tracking-widest">
              PARK STALLS & COMMISSION SCHEDULE
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {shops.map((shop) => {
              const shopOrders = orders.filter((o) => o.shopId === shop.id);
              const shopGross = shopOrders.reduce((s, o) => s + o.subtotal, 0);
              return (
                <div
                  key={shop.id}
                  className="rounded-[4px] border border-[#D6CFC2] bg-[#F6F3EC] p-4"
                >
                  <div className="mono-num text-[11px] font-semibold text-[#C84B31]">
                    {shop.stallNumber}
                  </div>
                  <div className="font-serif text-lg font-bold">{shop.name}</div>
                  <div className="mt-2 flex items-center justify-between mono-num text-xs">
                    <span>KOTs: {shopOrders.length}</span>
                    <span>Gross: ₹{shopGross}</span>
                    <span>Comm: {shop.commissionPct}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
