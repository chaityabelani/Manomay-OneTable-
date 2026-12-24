import React from "react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { AdminControlClient } from "@/app/admin/AdminControlClient";
import { getFoodPark, listOrders, listProducts, listShops } from "@/lib/data-service";
import {
  getPlatformSettings,
  listAllUsers,
  listAuditLogs,
  listPayoutRequests,
  listReviews,
} from "@/lib/portal-service";
import { signTableToken } from "@/lib/table-session";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const [park, shops, products, users, orders, reviews, payouts, settings, auditLogs] =
    await Promise.all([
      getFoodPark(),
      listShops(),
      listProducts({ includeUnavailable: true }),
      listAllUsers(),
      listOrders(),
      listReviews(true),
      listPayoutRequests("all"),
      getPlatformSettings(),
      listAuditLogs(),
    ]);

  const sampleTables = ["TBL-01", "TBL-04", "TBL-08", "TBL-12", "TBL-16", "TBL-20"];
  const signedTableLinks = sampleTables.map((tbl) => {
    const token = signTableToken(park.id, tbl);
    return {
      table: tbl,
      sig: token.split(".")[3] || "",
      href: `/menu?park=${park.id}&table=${tbl}&token=${encodeURIComponent(token)}`,
    };
  });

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
