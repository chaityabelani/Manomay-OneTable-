import React from "react";

interface DietMarkProps {
  isVeg: boolean;
  size?: "sm" | "md";
  showLabel?: boolean;
}

/**
 * Authentic FSSAI square dietary mark (no emojis).
 * Cardamom Sage (#2D5A43) for Veg; Tandoor Terracotta (#C84B31) for Non-Veg.
 */
export function DietMark({ isVeg, size = "md", showLabel = false }: DietMarkProps) {
  const boxClass = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4";

  return (
    <span className="inline-flex items-center gap-1.5 shrink-0">
      <span
        aria-label={isVeg ? "FSSAI Vegetarian" : "FSSAI Non-Vegetarian"}
        title={isVeg ? "FSSAI Vegetarian" : "FSSAI Non-Vegetarian"}
        className={`inline-flex items-center justify-center rounded-[2px] border-[1.5px] ${boxClass} ${
          isVeg
            ? "border-[#2D5A43] bg-[#FCFBF7]"
            : "border-[#C84B31] bg-[#FCFBF7]"
        }`}
      >
        {isVeg ? (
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
            isVeg ? "text-[#2D5A43]" : "text-[#C84B31]"
          }`}
        >
          {isVeg ? "VEG" : "NON-VEG"}
        </span>
      )}
    </span>
  );
}
