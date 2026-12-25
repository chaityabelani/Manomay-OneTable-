import React from "react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { AdminControlClient } from "@/app/admin/AdminControlClient";
import { getFoodPark, listOrders, listProducts, listShops } from "@/lib/data-service";
import {
  getPlatformSettings,
  listAllUsers,
  listAuditLogs,
  listParkTables,
  listPayoutRequests,
  listReviews,
} from "@/lib/portal-service";
import { buildSignedTableQrLinks } from "@/lib/table-session";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const [
    park,
    shops,
    products,
    users,
    orders,
    reviews,
    payouts,
    settings,
    auditLogs,
    tables,
  ] = await Promise.all([
    getFoodPark(),
    listShops(),
    listProducts({ includeUnavailable: true }),
    listAllUsers(),
    listOrders(),
    listReviews(true),
    listPayoutRequests("all"),
    getPlatformSettings(),
    listAuditLogs(),
    listParkTables(),
  ]);

  const signedTableLinks = buildSignedTableQrLinks(park.id, tables);

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1E1B18]">
      <BroadsheetHeader />
      <AdminControlClient
        initialPark={park}
        initialShops={shops}
        initialProducts={products}
        initialUsers={users}
        initialOrders={orders}
        initialReviews={reviews}
        initialPayouts={payouts}
        initialSettings={settings}
        initialAuditLogs={auditLogs}
        signedTableLinks={signedTableLinks}
      />
    </div>
  );
}
