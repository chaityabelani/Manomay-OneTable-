import Link from "next/link";
import { Store } from "lucide-react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";

export default function VendorNotFound() {
  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1E1B18]">
      <BroadsheetHeader />
      <main className="mx-auto max-w-2xl px-4 sm:px-6 py-16 text-center">
        <div className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-8 space-y-4">
          <div className="mx-auto h-12 w-12 rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] flex items-center justify-center">
            <Store className="h-6 w-6 text-[#C84B31]" />
          </div>
          <div className="mono-num text-xs font-semibold uppercase tracking-widest text-[#C84B31]">
            HTTP 404 · STALL NOT FOUND
          </div>
          <h1 className="font-serif text-3xl font-bold">
            We couldn’t find that vendor kitchen.
          </h1>
          <p className="text-sm text-[#6B645C]">
            The vendor slug may have changed or the stall is no longer active at this food park.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <Link
              href="/vendors"
              className="stamp-btn bg-[#C84B31] text-[#FFFFFF] px-5 py-2.5 text-xs font-semibold"
            >
              Browse All Vendors →
            </Link>
            <Link
              href="/menu"
              className="stamp-btn bg-[#FFFFFF] text-[#1E1B18] px-5 py-2.5 text-xs font-semibold"
            >
              Open Food Park Menu
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
