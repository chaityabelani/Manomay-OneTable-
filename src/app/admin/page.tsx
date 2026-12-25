import React from "react";
import { redirect } from "next/navigation";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { AdminControlClient } from "@/app/admin/AdminControlClient";
import { getCurrentSession } from "@/lib/auth";
import {
  getFoodPark,
  listFoodParks,
  listOrders,
  listProducts,
  listShops,
} from "@/lib/data-service";
import {
  getPlatformSettings,
  listAllUsers,
  listAuditLogs,
  listParkAdmins,
  listParkTables,
  listPayoutRequests,
  listReviews,
} from "@/lib/portal-service";
import { DEFAULT_PARK_ID } from "@/lib/seed";
import { buildSignedTableQrLinks } from "@/lib/table-session";

export const dynamic = "force-dynamic";

interface AdminPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const [session, sp, allParks] = await Promise.all([
    getCurrentSession("super-admin"),
    searchParams,
    listFoodParks(),
  ]);

  if (!session || session.role !== "super-admin") {
    redirect("/login/admin?error=unauthorized&next=/admin");
  }

  const isOwner = Boolean(session.isOwner);
  if (!isOwner && !session.assignedParkId) {
    redirect("/login/admin?error=unauthorized&next=/admin");
  }

  const requestedParkId = typeof sp.park === "string" ? sp.park : undefined;
  const activeParkId = isOwner
    ? allParks.find((p) => p.id === requestedParkId)?.id ||
      allParks[0]?.id ||
      DEFAULT_PARK_ID
    : session.assignedParkId!;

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
    parkAdmins,
  ] = await Promise.all([
    getFoodPark(activeParkId),
    listShops(activeParkId),
    listProducts({ parkId: activeParkId, includeUnavailable: true }),
    isOwner ? listAllUsers() : Promise.resolve([]),
    listOrders({ parkId: activeParkId }),
    listReviews(true),
    isOwner ? listPayoutRequests("all") : Promise.resolve([]),
    getPlatformSettings(),
    listAuditLogs(),
    listParkTables(activeParkId),
    isOwner ? listParkAdmins() : Promise.resolve([]),
  ]);

  const scopedAuditLogs = isOwner
    ? auditLogs
    : auditLogs.filter(
        (l) => l.targetId.includes(activeParkId) || l.actorName === session.name
      );

  const signedTableLinks = buildSignedTableQrLinks(park.id, tables);

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1E1B18]">
      <BroadsheetHeader />
      <AdminControlClient
        isOwner={isOwner}
        initialPark={park}
        initialParks={isOwner ? allParks : [park]}
        initialParkAdmins={parkAdmins}
        initialShops={shops}
        initialProducts={products}
        initialUsers={users}
        initialOrders={orders}
        initialReviews={reviews.filter((r) => !r.parkId || r.parkId === activeParkId)}
        initialPayouts={payouts}
        initialSettings={settings}
        initialAuditLogs={scopedAuditLogs}
        signedTableLinks={signedTableLinks}
      />
    </div>
  );
}
