import React from "react";

interface DietMarkProps {
  isVeg?: boolean;
  variant?: "veg" | "non-veg" | "mixed";
  size?: "sm" | "md";
  showLabel?: boolean;
}

/**
 * Authentic FSSAI square dietary mark (no emojis).
 * Cardamom Sage (#2D5A43) for Veg; Tandoor Terracotta (#C84B31) for Non-Veg;
 * Dual indicator when a counter serves both Veg and Non-Veg dishes.
 */
export function DietMark({
  isVeg = true,
  variant,
  size = "md",
  showLabel = false,
}: DietMarkProps) {
  const mode = variant ?? (isVeg ? "veg" : "non-veg");
  const boxClass = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4";

  if (mode === "mixed") {
    return (
      <span className="inline-flex items-center gap-1.5 shrink-0">
        <span
          aria-label="Serves Vegetarian and Non-Vegetarian"
          title="Serves Veg & Non-Veg"
          className="inline-flex items-center gap-0.5"
        >
          <span
            className={`inline-flex items-center justify-center rounded-[2px] border-[1.5px] ${boxClass} border-[#2D5A43] bg-[#FCFBF7]`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#2D5A43]" />
          </span>
          <span
            className={`inline-flex items-center justify-center rounded-[2px] border-[1.5px] ${boxClass} border-[#C84B31] bg-[#FCFBF7]`}
          >
            <svg
              viewBox="0 0 10 10"
              className="h-2 w-2 fill-[#C84B31]"
              aria-hidden="true"
            >
              <polygon points="5,1.5 9,8.5 1,8.5" />
            </svg>
          </span>
        </span>
        {showLabel && (
          <span className="mono-num text-[10px] font-medium uppercase tracking-wider text-[#1E1B18]">
            VEG &amp; NON-VEG
          </span>
        )}
      </span>
    );
  }

  const vegFlag = mode === "veg";

  return (
    <span className="inline-flex items-center gap-1.5 shrink-0">
      <span
        aria-label={vegFlag ? "FSSAI Vegetarian" : "FSSAI Non-Vegetarian"}
        title={vegFlag ? "FSSAI Vegetarian" : "FSSAI Non-Vegetarian"}
        className={`inline-flex items-center justify-center rounded-[2px] border-[1.5px] ${boxClass} ${
          vegFlag
            ? "border-[#2D5A43] bg-[#FCFBF7]"
            : "border-[#C84B31] bg-[#FCFBF7]"
        }`}
      >
        {vegFlag ? (
          <span className="h-1.5 w-1.5 rounded-full bg-[#2D5A43]" />
        ) : (
          <svg
            viewBox="0 0 10 10"
            className="h-2 w-2 fill-[#C84B31]"
            aria-hidden="true"
          >
            <polygon points="5,1.5 9,8.5 1,8.5" />
          </svg>
        )}
      </span>
      {showLabel && (
        <span
          className={`mono-num text-[10px] font-medium uppercase tracking-wider ${
            vegFlag ? "text-[#2D5A43]" : "text-[#C84B31]"
          }`}
        >
          {vegFlag ? "VEG" : "NON-VEG"}
        </span>
      )}
    </span>
  );
}
