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

  return (
    <div
      role="status"
      className={`w-full max-w-sm rounded-[4px] border border-[#1C1917] bg-[#FCFBF7] p-3.5 shadow-stamp transition-all`}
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
                  : "border-[#1C1917] text-[#1C1917] bg-[#F6F3EC]"
            }`}
          >
            {notification.kotCode} · {notification.status}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onDismiss(notification.id)}
          aria-label="Dismiss notification"
          className="text-[#6B645C] hover:text-[#1C1917]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-[#1C1917]">
        {notification.message}
      </p>

      <div className="mt-2.5 pt-2 ticket-tear flex items-center justify-between text-[11px]">
        <span className="mono-num text-[#6B645C]">{notification.tableNumber}</span>
        <Link
          href={`/confirmation?table=${encodeURIComponent(notification.tableNumber)}`}
          className="mono-num font-semibold text-[#C84B31] hover:underline"
        >
          VIEW LIVE TICKET →
        </Link>
      </div>
    </div>
  );
}
