export const FALLBACK_DISH_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" fill="none">
      <rect width="80" height="80" rx="6" fill="#F6F3EC"/>
      <circle cx="40" cy="40" r="24" stroke="#1E1B18" stroke-width="2" stroke-dasharray="4 3"/>
      <circle cx="40" cy="40" r="12" fill="#C84B31" fill-opacity="0.22"/>
      <circle cx="40" cy="40" r="4" fill="#1E1B18"/>
    </svg>`
  );

function dishBadgeSvg(bg: string, accent: string, shape: "bowl" | "roll" | "cup" | "dosa") {
  const artwork =
    shape === "bowl"
      ? `<circle cx="40" cy="42" r="20" fill="${accent}" fill-opacity="0.22" stroke="#1E1B18" stroke-width="2"/>
         <circle cx="34" cy="39" r="5" fill="${accent}"/>
         <circle cx="46" cy="43" r="4" fill="#2D5A43"/>
         <circle cx="40" cy="34" r="3" fill="#C98A1C"/>`
      : shape === "roll"
        ? `<rect x="18" y="31" width="44" height="18" rx="9" transform="rotate(-14 40 40)" fill="${accent}" fill-opacity="0.25" stroke="#1E1B18" stroke-width="2"/>
           <line x1="28" y1="36" x2="36" y2="46" stroke="#1E1B18" stroke-width="1.8"/>
           <line x1="42" y1="33" x2="50" y2="43" stroke="#1E1B18" stroke-width="1.8"/>`
        : shape === "cup"
          ? `<path d="M26 28h28l-4 28H30l-4-28z" fill="${accent}" fill-opacity="0.25" stroke="#1E1B18" stroke-width="2"/>
             <path d="M34 22c0-3 3-4 3-7M44 22c0-3 3-4 3-7" stroke="#C84B31" stroke-width="2" stroke-linecap="round"/>`
          : `<path d="M18 50 L40 24 L62 50 Z" fill="${accent}" fill-opacity="0.25" stroke="#1E1B18" stroke-width="2" stroke-linejoin="round"/>
             <circle cx="54" cy="52" r="6" fill="#2D5A43" fill-opacity="0.4" stroke="#1E1B18" stroke-width="1.5"/>`;

  return (
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" fill="none">
        <rect width="80" height="80" rx="6" fill="${bg}"/>
        ${artwork}
      </svg>`
    )
  );
}

export const FOOD_IMAGE_MAP: Record<string, string> = {
  "prod-butter-pav-bhaji": dishBadgeSvg("#FAF8F4", "#C84B31", "bowl"),
  "prod-cheese-tawa-pulao": dishBadgeSvg("#FAF8F4", "#C98A1C", "bowl"),
  "prod-masala-pav": dishBadgeSvg("#FAF8F4", "#C84B31", "roll"),
  "prod-chicken-tikka-roll": dishBadgeSvg("#FAF8F4", "#C84B31", "roll"),
  "prod-mutton-seekh-plate": dishBadgeSvg("#FAF8F4", "#C84B31", "roll"),
  "prod-paneer-angara-roll": dishBadgeSvg("#FAF8F4", "#2D5A43", "roll"),
  "prod-chicken-dum-biryani": dishBadgeSvg("#FAF8F4", "#C98A1C", "bowl"),
  "prod-desighee-aloo-tikki": dishBadgeSvg("#FAF8F4", "#C98A1C", "bowl"),
  "prod-palak-patta-chaat": dishBadgeSvg("#FAF8F4", "#2D5A43", "bowl"),
  "prod-golgappa-6pcs": dishBadgeSvg("#FAF8F4", "#2D5A43", "bowl"),
  "prod-irani-dum-chai": dishBadgeSvg("#FAF8F4", "#C98A1C", "cup"),
  "prod-bun-maska-jam": dishBadgeSvg("#FAF8F4", "#C84B31", "bowl"),
  "prod-kesar-badam-lassi": dishBadgeSvg("#FAF8F4", "#C98A1C", "cup"),
  "prod-ghee-podi-masala-dosa": dishBadgeSvg("#FAF8F4", "#C98A1C", "dosa"),
  "prod-degree-filter-kaapi": dishBadgeSvg("#FAF8F4", "#1E1B18", "cup"),
};

export function getDishImageUrl(productId: string): string {
  return FOOD_IMAGE_MAP[productId] ?? FALLBACK_DISH_IMAGE;
}
