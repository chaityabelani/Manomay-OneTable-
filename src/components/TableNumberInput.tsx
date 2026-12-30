"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { useCartStore } from "@/store/useCartStore";

interface TableNumberInputProps {
  defaultTable?: string;
  compact?: boolean;
}

function normalizeInputCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/^TBL[-_\s]?/i, "");
  if (!cleaned) return "08";
  return /^\d$/.test(cleaned) ? `0${cleaned}` : cleaned;
}

export function TableNumberInput({
  defaultTable = "08",
  compact = false,
}: TableNumberInputProps) {
  const router = useRouter();
  const storedTable = useCartStore((s) => s.tableNumber);
  const setTableContext = useCartStore((s) => s.setTableContext);

  const [mounted, setMounted] = useState(false);
  const [table, setTable] = useState(defaultTable);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    if (storedTable) {
      setTable(storedTable.replace(/^TBL[-_]?/i, "") || defaultTable);
    }
  }, [storedTable, defaultTable]);

  useEffect(() => {
    if (!savedBanner) return;
    const t = setTimeout(() => setSavedBanner(null), 3000);
    return () => clearTimeout(t);
  }, [savedBanner]);

  const applyTable = (rawValue: string, navigateToMenu = false) => {
    const code = normalizeInputCode(rawValue);
    const fullTable = `TBL-${code}`;
    setTable(code);
    setTableContext({
      tableNumber: fullTable,
      verified: false,
    });
    setSavedBanner(`Table switched to ${fullTable}`);
    if (navigateToMenu) {
      router.push(`/menu?table=${encodeURIComponent(code)}`);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    applyTable(table, true);
  };

  const activeFull = mounted
    ? storedTable || `TBL-${normalizeInputCode(table)}`
    : `TBL-${normalizeInputCode(defaultTable)}`;

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="mono-num text-[11px] font-semibold uppercase tracking-wider text-[#6B645C]">
            Active Table:{" "}
            <strong className="text-[#1E1B18]">{activeFull}</strong>
          </span>
          {savedBanner && (
            <span className="mono-num inline-flex items-center gap-1 text-[11px] font-semibold text-[#2D5A43]">
              <Check className="h-3.5 w-3.5" />
              {savedBanner}
            </span>
          )}
        </div>
      )}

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

        {!compact && (
          <button
            type="button"
            onClick={() => applyTable(table, false)}
            className="min-h-[48px] w-full sm:w-auto rounded-[4px] border border-[#1E1B18] bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#1E1B18] hover:bg-[#F6F3EC] transition-colors"
          >
            Change Table
          </button>
        )}

        <button
          type="submit"
          className="min-h-[48px] w-full sm:w-auto stamp-btn inline-flex items-center justify-center gap-2 bg-[#C84B31] text-[#FFFFFF] px-5 py-2.5 text-sm font-medium tracking-wide"
        >
          <span>{compact ? "Bind Table" : "Open Table Menu"}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {!compact && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="mono-num uppercase tracking-wider text-[#6B645C]">
            Quick Switch:
          </span>
          {["02", "04", "08", "12", "18"].map((num) => {
            const isSelected = activeFull === `TBL-${num}`;
            return (
              <button
                key={num}
                type="button"
                onClick={() => applyTable(num, false)}
                className={`min-h-[40px] mono-num px-3 py-1.5 rounded-[4px] border transition-colors ${
                  isSelected
                    ? "border-[#1C1917] bg-[#1C1917] text-[#FCFBF7]"
                    : "border-[#D6CFC2] bg-[#FCFBF7] text-[#1C1917] hover:border-[#1C1917]"
                }`}
              >
                TBL-{num}
              </button>
            );
          })}
        </div>
      )}
    </form>
  );
}
