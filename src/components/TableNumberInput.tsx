"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";

interface TableNumberInputProps {
  defaultTable?: string;
  compact?: boolean;
}

export function TableNumberInput({
  defaultTable = "08",
  compact = false,
}: TableNumberInputProps) {
  const router = useRouter();
  const [table, setTable] = useState(defaultTable);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = table.trim().replace(/^tbl[-_]?/i, "") || "08";
    router.push(`/menu?table=${encodeURIComponent(cleaned)}`);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="flex-1 min-h-[48px] flex items-center bg-[#FFFFFF] border border-[#1E1B18] rounded-[4px] px-3 py-2.5 focus-within:ring-1 focus-within:ring-[#1E1B18]">
          <span className="mono-num text-xs font-semibold tracking-widest text-[#6B645C] pr-2.5 border-r border-[#EAE4DA]">
            TBL-
          </span>
          <input
            type="text"
            value={table}
            onChange={(e) => setTable(e.target.value.toUpperCase())}
            placeholder="08"
            aria-label="Table number"
            maxLength={8}
            className="mono-num w-full bg-transparent pl-2.5 text-base font-semibold text-[#1E1B18] placeholder:text-[#9C9488] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="min-h-[48px] stamp-btn inline-flex items-center justify-center gap-2 bg-[#C84B31] text-[#FFFFFF] px-5 py-2.5 text-sm font-medium tracking-wide"
        >
          <span>{compact ? "Bind Table" : "Open Table Menu"}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {!compact && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="mono-num uppercase tracking-wider text-[#6B645C]">
            Quick Bind:
          </span>
          {["04", "08", "12", "18"].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => {
                setTable(num);
                router.push(`/menu?table=${num}`);
              }}
              className="mono-num px-2 py-0.5 rounded-[4px] border border-[#D6CFC2] bg-[#FCFBF7] text-[#1C1917] hover:border-[#1C1917] transition-colors"
            >
              TBL-{num}
            </button>
          ))}
        </div>
      )}
    </form>
  );
}
