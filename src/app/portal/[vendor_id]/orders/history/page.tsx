"use client";

import React, { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Download, Search } from "lucide-react";
import { useVendorOrders } from "@/hooks/useVendorOrders";
import { STATUS_DISPLAY } from "@/hooks/useLiveTickets";

export default function VendorCompletedOrdersPage() {
  const { vendor_id } = useParams<{ vendor_id: string }>();
  const vendorId = decodeURIComponent(vendor_id);
  const { orders } = useVendorOrders(vendorId);
  const [query, setQuery] = useState("");

  const completedOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (o.status !== "delivered" && o.status !== "cancelled") return false;
      if (q) {
        return (
          o.kotCode.toLowerCase().includes(q) ||
          o.receiptCode.toLowerCase().includes(q) ||
          o.tableNumber.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, query]);

  const totalDeliveredValue = useMemo(
    () =>
      completedOrders
        .filter((o) => o.status === "delivered")
        .reduce((sum, o) => sum + o.subtotal, 0),
    [completedOrders]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="mono-num text-[11px] font-semibold uppercase tracking-widest text-[#2D5A43]">
            FULFILLED ARCHIVE
          </span>
          <h2 className="font-serif text-3xl font-bold">Completed Orders</h2>
        </div>
        <a
          href="/api/vendor/export"
          className="stamp-btn inline-flex items-center gap-1.5 bg-[#FFFFFF] text-[#1E1B18] px-4 py-2 text-xs font-semibold"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export Settlement .XLSX</span>
        </a>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-[#EAE4DA] bg-[#FFFFFF] rounded-[4px] p-4">
        <div className="mono-num text-xs">
          <span className="text-[#6B645C]">DELIVERED REVENUE:</span>{" "}
          <strong className="text-[#2D5A43]">₹{totalDeliveredValue}</strong>{" "}
          <span className="text-[#6B645C]">({completedOrders.length} orders)</span>
        </div>

        <div className="min-h-[42px] flex items-center gap-2 rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 py-1.5 w-full sm:w-auto sm:min-w-[220px]">
          <Search className="h-3.5 w-3.5 text-[#6B645C] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search KOT, receipt, table..."
            className="w-full min-w-0 bg-transparent text-xs focus:outline-none"
          />
        </div>
      </div>

      {completedOrders.length === 0 ? (
        <div className="border border-dashed border-[#D6CFC2] bg-[#FFFFFF] rounded-[4px] p-10 text-center text-xs text-[#6B645C]">
          No completed or cancelled orders recorded yet.
        </div>
      ) : (
        <>
          <div className="md:hidden space-y-3">
            {completedOrders.map((ord) => (
              <div
                key={ord.id}
                className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="mono-num text-sm font-bold text-[#1E1B18]">
                      {ord.kotCode} · {ord.tableNumber}
                    </div>
                    <div className="mono-num text-[10px] text-[#6B645C]">
                      {ord.receiptCode}
                    </div>
                  </div>
                  <span
                    className={`mono-num px-2 py-0.5 rounded-[4px] border text-[10px] font-semibold uppercase ${
                      ord.status === "delivered"
                        ? "border-[#2D5A43] text-[#2D5A43]"
                        : "border-[#C84B31] text-[#C84B31]"
                    }`}
                  >
                    {STATUS_DISPLAY[ord.status]}
                  </span>
                </div>
                <div className="text-xs text-[#44403C]">
                  {ord.items.map((i) => `${i.name} ×${i.quantity}`).join(", ")}
                </div>
                <div className="pt-2 border-t border-dashed border-[#EAE4DA] flex items-center justify-between mono-num text-xs">
                  <span className="text-[#6B645C]">
                    {new Date(ord.updatedAt).toLocaleTimeString()}
                  </span>
                  <span className="font-bold text-[#1E1B18]">₹{ord.subtotal}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#1E1B18] bg-[#FAF8F4] mono-num text-[10px] uppercase text-[#6B645C]">
                  <th className="p-3">KOT / Receipt</th>
                  <th className="p-3">Table</th>
                  <th className="p-3">Items</th>
                  <th className="p-3">Subtotal</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE4DA]">
                {completedOrders.map((ord) => (
                  <tr key={ord.id}>
                    <td className="p-3 mono-num font-bold">
                      {ord.kotCode}
                      <div className="text-[10px] font-normal text-[#6B645C]">
                        {ord.receiptCode}
                      </div>
                    </td>
                    <td className="p-3 mono-num">{ord.tableNumber}</td>
                    <td className="p-3">
                      {ord.items.map((i) => `${i.name} ×${i.quantity}`).join(", ")}
                    </td>
                    <td className="p-3 mono-num font-bold">₹{ord.subtotal}</td>
                    <td className="p-3">
                      <span
                        className={`mono-num px-2 py-0.5 rounded-[4px] border text-[10px] font-semibold uppercase ${
                          ord.status === "delivered"
                            ? "border-[#2D5A43] text-[#2D5A43]"
                            : "border-[#C84B31] text-[#C84B31]"
                        }`}
                      >
                        {STATUS_DISPLAY[ord.status]}
                      </span>
                    </td>
                    <td className="p-3 mono-num text-[11px] text-[#6B645C]">
                      {new Date(ord.updatedAt).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
