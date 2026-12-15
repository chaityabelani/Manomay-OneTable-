import { NextResponse } from "next/server";
import { listShops } from "@/lib/data-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const shops = await listShops();
  return NextResponse.json({
    shops: shops.map((s) => ({
      id: s.id,
      stallNumber: s.stallNumber,
      name: s.name,
      cuisine: s.cuisine,
      slug: s.slug || s.id,
    })),
  });
}
