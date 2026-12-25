import React from "react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { MenuBroadsheetClient } from "@/app/menu/MenuBroadsheetClient";
import {
  getFoodPark,
  listProducts,
  listShops,
  resolveOrCreateTableSession,
} from "@/lib/data-service";

export const dynamic = "force-dynamic";

interface MenuPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function MenuPage({ searchParams }: MenuPageProps) {
  const sp = await searchParams;
  const parkId = typeof sp.park === "string" ? sp.park : undefined;
  const table = typeof sp.table === "string" ? sp.table : "08";
  const token = typeof sp.token === "string" ? sp.token : undefined;

  const [park, shops, products, session] = await Promise.all([
    getFoodPark(parkId, true),
    listShops(parkId, true),
    listProducts({ parkId, includeUnavailable: false, forceFresh: true }),
    resolveOrCreateTableSession({ parkId, table, token }),
  ]);

  return (
    <div className="min-h-screen bg-[#F6F3EC] text-[#1C1917]">
      <BroadsheetHeader />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 sm:py-8">
        <MenuBroadsheetClient
          park={park}
          shops={shops}
          initialProducts={products}
          initialSession={session}
        />
      </main>
    </div>
  );
}
