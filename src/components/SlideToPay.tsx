"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";

interface SlideToPayProps {
  amount: number;
  stallCount: number;
  disabled?: boolean;
  onConfirm: () => void;
}

/**
 * Ergonomic bottom-anchored Slide-to-Pay bar with responsive pixel travel
 * and an accessible 1-tap fallback button.
 */
export function SlideToPay({
  amount,
  stallCount,
  disabled = false,
  onConfirm,
}: SlideToPayProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [translateX, setTranslateX] = useState(0);
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const handleSize = 48;

  const getMaxTravel = () => {
    if (!trackRef.current) return 220;
    return Math.max(1, trackRef.current.clientWidth - handleSize - 8);
  };

  const triggerConfirm = () => {
    if (disabled || confirmed) return;
    const maxTravel = getMaxTravel();
    setConfirmed(true);
    setProgress(1);
    setTranslateX(maxTravel);
    onConfirm();
  };

  useEffect(() => {
    if (!disabled && confirmed) {
      setConfirmed(false);
      setProgress(0);
      setTranslateX(0);
    }
  }, [disabled, confirmed]);

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging || disabled || confirmed || !trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const maxTravel = Math.max(1, rect.width - handleSize - 8);
    const offset = Math.min(
      maxTravel,
      Math.max(0, e.clientX - rect.left - handleSize / 2)
    );
    const ratio = offset / maxTravel;
    setTranslateX(offset);
    setProgress(ratio);
    if (ratio >= 0.88) {
      setDragging(false);
      triggerConfirm();
    }
  };

  const handlePointerUp = () => {
    if (!dragging) return;
    setDragging(false);
    if (progress < 0.88) {
      setProgress(0);
      setTranslateX(0);
    }
  };

  return (
    <div className="space-y-2.5">
      <div
        ref={trackRef}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className={`relative h-14 w-full select-none touch-none overflow-hidden rounded-[4px] border border-[#1C1917] bg-[#1E1B18] text-[#FAF8F4] p-1 flex items-center ${
          disabled ? "opacity-60 pointer-events-none" : ""
        }`}
      >
        <div
          className="absolute inset-y-0 left-0 bg-[#2D5A43] transition-[width] duration-75"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />

        <button
          type="button"
          disabled={disabled}
          onPointerDown={(e) => {
            if (disabled || confirmed) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            setDragging(true);
          }}
          aria-label={`Slide or press to pay ₹${amount}`}
          style={{ transform: `translateX(${translateX}px)` }}
          className="relative z-10 h-12 w-12 shrink-0 touch-none rounded-[4px] border border-[#1C1917] bg-[#C84B31] text-[#FFFFFF] flex items-center justify-center shadow-stamp-sm cursor-grab active:cursor-grabbing"
        >
          {confirmed ? (
            <CheckCircle2 className="h-5 w-5" />
          ) : (
            <ArrowRight className="h-5 w-5" />
          )}
        </button>

        <div className="relative z-0 flex-1 text-center pl-2 pr-3 sm:px-3 pointer-events-none">
          <span className="mono-num text-[11px] sm:text-xs font-semibold tracking-wider uppercase leading-tight">
            {confirmed
              ? "DISPATCHING ATOMIC KOTs…"
              : `SLIDE TO PAY ₹${amount} · ${stallCount} KOT${stallCount > 1 ? "S" : ""}`}
          </span>
        </div>
      </div>

      <button
        type="button"
        disabled={disabled || confirmed}
        onClick={triggerConfirm}
        className="w-full min-h-[48px] stamp-btn bg-[#C84B31] text-[#FFFFFF] px-3 text-[11px] sm:text-xs font-semibold tracking-wider uppercase flex items-center justify-center gap-2 disabled:opacity-60"
      >
        <CheckCircle2 className="h-4 w-4" />
        <span>
          {confirmed
            ? "DISPATCHING…"
            : `OR TAP TO PAY ₹${amount} & FIRE ${stallCount} KITCHEN${
                stallCount > 1 ? "S" : ""
              }`}
        </span>
      </button>
    </div>
  );
}
