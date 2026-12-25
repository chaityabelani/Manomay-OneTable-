"use server";

import { listProducts, listShops } from "@/lib/data-service";
import type { ProductDTO, ShopDTO } from "@/types/manomay";

export interface SearchResultItem {
  product: ProductDTO;
  shop: ShopDTO;
}

/**
 * Intent + FSSAI Dietary search (e.g. "spicy veg under ₹150", "jain chaat", "quick under 10m").
 */
export async function searchFoodCourt(params: {
  query?: string;
  vegFilter?: "all" | "veg" | "non-veg";
  parkId?: string;
}): Promise<SearchResultItem[]> {
  const [shops, products] = await Promise.all([
    listShops(params.parkId, true),
    listProducts({ parkId: params.parkId, includeUnavailable: false, forceFresh: true }),
  ]);

  const shopMap = new Map(shops.map((s) => [s.id, s]));
  const raw = (params.query || "").trim().toLowerCase();

  // Parse intent tokens
  let maxPrice: number | null = null;
  const priceMatch = raw.match(/(?:under|below|less than|<)\s*₹?\s*(\d+)/i);
  if (priceMatch) {
    maxPrice = Number(priceMatch[1]);
  }

  let maxPrep: number | null = null;
  const prepMatch = raw.match(/(?:under|within|<)\s*(\d+)\s*(?:m|min|mins|minutes)/i);
  if (prepMatch) {
    maxPrep = Number(prepMatch[1]);
  } else if (raw.includes("quick") || raw.includes("fast")) {
    maxPrep = 8;
  }

  // Explicit dietary filter button takes precedence over keyword inference so both cannot conflict
  const explicitFilter = params.vegFilter ?? "all";
  const wantsVeg =
    explicitFilter === "veg" ||
    (explicitFilter === "all" && /\bveg\b/.test(raw) && !/\bnon[-\s]?veg\b/.test(raw));
  const wantsNonVeg =
    explicitFilter === "non-veg" ||
    (explicitFilter === "all" && /\bnon[-\s]?veg\b/.test(raw));
  const wantsSpicy = raw.includes("spicy") || raw.includes("teekha");
  const wantsJain = raw.includes("jain");

  // Clean semantic keywords after stripping intent modifiers
  const stopWords = new Set([
    "under",
    "below",
    "less",
    "than",
    "within",
    "veg",
    "non-veg",
    "non",
    "spicy",
    "teekha",
    "jain",
    "quick",
    "fast",
    "rs",
    "inr",
    "min",
    "mins",
    "minutes",
  ]);
  const keywords = raw
    .replace(/₹\s*\d+/g, " ")
    .replace(/\b\d+\s*(?:m|min|mins|minutes)?\b/g, " ")
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z0-9]/g, ""))
    .filter((w) => w.length > 1 && !stopWords.has(w));

  const results: SearchResultItem[] = [];
  for (const product of products) {
    const shop = shopMap.get(product.shopId);
    if (!shop) continue;

    if (wantsVeg && !product.isVeg) continue;
    if (wantsNonVeg && product.isVeg) continue;
    if (maxPrice !== null && product.price > maxPrice) continue;
    if (maxPrep !== null && product.estimatedPrepMinutes > maxPrep) continue;
    if (wantsSpicy && product.spiceLevel !== "spicy") continue;
    if (wantsJain && !product.isJainAvailable) continue;

    if (keywords.length > 0) {
      const haystack = [
        product.name,
        product.description,
        product.category,
        ...(product.tags || []),
        shop.name,
        shop.cuisine,
      ]
        .join(" ")
        .toLowerCase();

      const matched = keywords.every((kw) => haystack.includes(kw));
      if (!matched) continue;
    }

    results.push({ product, shop });
  }

  return results;
}
