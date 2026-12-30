"use client";

import React from "react";
import Link from "next/link";
import { Bell, CheckCircle2, Flame, X } from "lucide-react";
import type { NotificationDTO } from "@/types/manomay";

interface OrderToastProps {
  notification: NotificationDTO;
  onDismiss: (id: string) => void;
}

export function OrderToast({ notification, onDismiss }: OrderToastProps) {
  const isReady = notification.status === "ready";
  const isPreparing = notification.status === "preparing";
  const isPlaced = notification.status === "placed";

  const badgeLabel = isReady
    ? `READY FOR PICKUP · ${notification.kotCode}`
    : isPlaced
      ? `NEW ORDER RECEIVED · ${notification.kotCode}`
      : `${notification.kotCode} · ${notification.status}`;

  const actionHref = isPlaced
    ? notification.shopId
      ? `/portal/${encodeURIComponent(notification.shopId)}/orders/active`
      : "/vendor"
    : `/confirmation?table=${encodeURIComponent(notification.tableNumber)}${
        notification.parkId ? `&park=${encodeURIComponent(notification.parkId)}` : ""
      }`;
  const actionLabel = isPlaced
    ? "OPEN QUEUE →"
    : isReady
      ? "PICKUP TICKET →"
      : "VIEW LIVE TICKET →";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`w-full max-w-sm rounded-[4px] border-2 bg-[#FCFBF7] p-3.5 shadow-stamp transition-all anim-sizzle-in ${
        isReady ? "border-[#2D5A43]" : "border-[#C84B31]"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          {isReady ? (
            <CheckCircle2 className="h-4 w-4 text-[#2D5A43] shrink-0" />
          ) : isPreparing ? (
            <Flame className="h-4 w-4 text-[#C98A1C] shrink-0" />
          ) : (
            <Bell className="h-4 w-4 text-[#C84B31] shrink-0" />
          )}
          <span
            className={`mono-num text-[11px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-[4px] border ${
              isReady
                ? "border-[#2D5A43] text-[#2D5A43] bg-[#F6F3EC]"
                : isPreparing
                  ? "border-[#C98A1C] text-[#C98A1C] bg-[#F6F3EC]"
                  : "border-[#C84B31] text-[#C84B31] bg-[#F6F3EC]"
            }`}
          >
            {badgeLabel}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onDismiss(notification.id)}
          aria-label="Dismiss notification"
          className="min-h-[36px] min-w-[36px] -mr-1.5 -mt-1.5 flex items-center justify-center rounded-[4px] text-[#6B645C] hover:text-[#1C1917] hover:bg-[#EAE4DA]/50 shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-[#1C1917]">
        {notification.message}
      </p>

      <div className="mt-2.5 pt-2 ticket-tear flex items-center justify-between text-[11px]">
        <span className="mono-num text-[#6B645C]">
          {notification.tableNumber} · {notification.stallNumber}
        </span>
        <Link
          href={actionHref}
          onClick={() => onDismiss(notification.id)}
          className={`mono-num font-semibold hover:underline ${
            isReady ? "text-[#2D5A43]" : "text-[#C84B31]"
          }`}
        >
          {actionLabel}
        </Link>
      </div>
    </div>
  );
}
