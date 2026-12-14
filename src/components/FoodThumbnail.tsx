"use client";

import React, { useState } from "react";
import { FALLBACK_DISH_IMAGE, getDishImageUrl } from "@/lib/food-images";

interface FoodThumbnailProps {
  productId: string;
  alt: string;
  size?: "sm" | "md";
}

export function FoodThumbnail({
  productId,
  alt,
  size = "md",
}: FoodThumbnailProps) {
  const [src, setSrc] = useState(() => getDishImageUrl(productId));
  const dims = size === "sm" ? "h-10 w-10" : "h-12 w-12 sm:h-14 sm:w-14";

  return (
    <div
      className={`relative ${dims} shrink-0 overflow-hidden rounded-[4px] border border-[#EAE4DA] bg-[#F6F3EC]`}
    >
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => {
          if (src !== FALLBACK_DISH_IMAGE) {
            setSrc(FALLBACK_DISH_IMAGE);
          }
        }}
        className="h-full w-full object-cover transition-transform duration-200 hover:scale-105"
      />
    </div>
  );
}
