import { NextResponse } from "next/server";
import { listFoodParks, listShops } from "@/lib/data-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const [shops, parks] = await Promise.all([listShops("all"), listFoodParks()]);
  const parkMap = new Map(parks.map((p) => [p.id, p]));

  return NextResponse.json({
    parks: parks.map((p) => ({
      id: p.id,
      name: p.name,
      city: p.city,
      address: p.address,
    })),
    shops: shops.map((s) => ({
      id: s.id,
      parkId: s.parkId,
      parkName: parkMap.get(s.parkId)?.name ?? "Main Food Park",
      stallNumber: s.stallNumber,
      name: s.name,
      cuisine: s.cuisine,
      slug: s.slug || s.id,
    })),
  });
}
