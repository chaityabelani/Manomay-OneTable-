"use client";

import React from "react";

interface ManomayLoadingScreenProps {
  subtitle?: string;
  fadingOut?: boolean;
  onSkip?: () => void;
}

export function ManomayLoadingScreen({
  subtitle = "Deliciousness Delivered",
  fadingOut = false,
  onSkip,
}: ManomayLoadingScreenProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Manomay"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#FAF8F4] px-6 text-[#1E1B18] transition-opacity duration-300 ${
        fadingOut ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Subtle radial spice rings */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute left-1/2 top-1/2 h-[210px] w-[210px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-[#D6A02E]/25" />
        <div className="absolute left-1/2 top-1/2 h-[280px] w-[280px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dotted border-[#C84B31]/15" />
      </div>

      {/* Compact Culinary Visual Stage: Sizzling Pan + Swirl + Wordmark */}
      <div className="relative flex flex-col items-center">
        <div className="relative flex h-28 w-48 items-center justify-center">
          <svg
            viewBox="0 0 220 220"
            className="anim-swirl-spin pointer-events-none absolute h-32 w-32 opacity-85"
            aria-hidden="true"
          >
            <path
              d="M 110 18 A 92 92 0 0 1 196 135"
              fill="none"
              stroke="#189A8E"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M 192 152 A 92 92 0 0 1 42 172"
              fill="none"
              stroke="#C84B31"
              strokeWidth="6.5"
              strokeLinecap="round"
            />
            <path
              d="M 28 148 A 92 92 0 0 1 92 20"
              fill="none"
              stroke="#E09F3E"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle cx="195" cy="82" r="3.5" fill="#C84B31" />
            <circle cx="48" cy="48" r="3" fill="#2D5A43" />
            <circle cx="164" cy="186" r="3" fill="#D6A02E" />
            <circle cx="24" cy="108" r="2.5" fill="#E97B38" />
          </svg>

          {/* Animated Sizzling Skillet & Tossing Fresh Ingredients */}
          <div className="relative z-10 flex flex-col items-center">
            <div className="relative -mb-1.5 flex items-end justify-center gap-2">
              <span
                aria-hidden="true"
                className="anim-steam-wisp absolute -top-4 left-1/2 -translate-x-4 h-4 w-1 rounded-full bg-[#C98A1C]/40"
              />
              <span
                aria-hidden="true"
                className="anim-steam-wisp absolute -top-5 left-1/2 translate-x-1.5 h-4 w-1 rounded-full bg-[#C84B31]/30"
                style={{ animationDelay: "0.4s" }}
              />

              {/* Red Chili */}
              <svg
                viewBox="0 0 28 28"
                className="anim-ingredient-float h-4 w-4"
                style={{ animationDelay: "0.05s" }}
                aria-hidden="true"
              >
                <path
                  d="M7 21 C12 21 20 15 21 7 C17 7 15 9 13 12 C11 15 9 18 7 21 Z"
                  fill="#C84B31"
                />
                <path
                  d="M20 7 C21 5 23 4 24 5"
                  stroke="#2D5A43"
                  strokeWidth="2"
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>

              {/* Tomato */}
              <svg
                viewBox="0 0 28 28"
                className="anim-ingredient-float h-5 w-5"
                style={{ animationDelay: "0.28s" }}
                aria-hidden="true"
              >
                <circle cx="14" cy="15" r="8" fill="#E04F33" />
                <circle cx="11.5" cy="12.5" r="2" fill="#FFFFFF" opacity="0.35" />
                <path
                  d="M11 7 L14 9 L17 7 M14 6 L14 9"
                  stroke="#2D5A43"
                  strokeWidth="2"
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>

              {/* Garlic */}
              <svg
                viewBox="0 0 28 28"
                className="anim-ingredient-float h-4 w-4"
                style={{ animationDelay: "0.52s" }}
                aria-hidden="true"
              >
                <path
                  d="M14 6 C18 9 20 14 20 17 A6 6 0 0 1 8 17 C8 14 10 9 14 6 Z"
                  fill="#F3EBDD"
                  stroke="#D6CFC2"
                  strokeWidth="1.2"
                />
                <path
                  d="M14 6 C14 12 14 18 14 22"
                  stroke="#D6CFC2"
                  strokeWidth="1"
                />
              </svg>
            </div>

            {/* Compact Skillet / Wok Pan */}
            <svg
              viewBox="0 0 120 38"
              className="anim-pan-toss h-7 w-20 drop-shadow-sm"
              aria-hidden="true"
            >
              <path
                d="M16 14 H76 C75 28 65 34 46 34 C27 34 17 28 16 14 Z"
                fill="#22272A"
              />
              <ellipse cx="46" cy="14" rx="30" ry="4.5" fill="#374147" />
              <path
                d="M75 16 L112 9"
                stroke="#1C1917"
                strokeWidth="5"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        {/* Compact Wordmark with twin herb leaves */}
        <div className="anim-wordmark-rise relative mt-1 flex items-start justify-center">
          <span className="font-serif text-3xl sm:text-4xl font-bold italic tracking-tight text-[#1E1B18]">
            manomay
          </span>
          <svg
            viewBox="0 0 36 28"
            className="-ml-1.5 -mt-1.5 h-5 w-7 shrink-0"
            aria-hidden="true"
          >
            <path
              d="M6 24 C7 14 14 6 24 4 C22 14 15 21 6 24 Z"
              fill="#3A8E42"
            />
            <path
              d="M15 23 C19 16 25 12 33 12 C29 19 23 23 15 23 Z"
              fill="#58B347"
            />
          </svg>
        </div>

        {/* Minimal Loader Spinner + Subtitle */}
        <div className="mt-2.5 flex flex-col items-center gap-1.5">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#EAE4DA] border-t-[#1E1B18]" />
          <p className="text-xs sm:text-sm font-medium tracking-wide text-[#44403C]">
            {subtitle}
          </p>
        </div>

        {onSkip && (
          <button
            type="button"
            onClick={onSkip}
            className="mt-4 mono-num text-[10px] font-semibold uppercase tracking-wider text-[#6B645C] underline-offset-4 hover:text-[#1E1B18] hover:underline"
          >
            Skip Intro →
          </button>
        )}
      </div>
    </div>
  );
}
