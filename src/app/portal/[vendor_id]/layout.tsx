import React from "react";
import { notFound, redirect } from "next/navigation";
import { VendorPortalShell } from "@/components/VendorPortalShell";
import { getCurrentSession } from "@/lib/auth";
import { getFoodPark, resolveShopForSession } from "@/lib/data-service";

export const dynamic = "force-dynamic";

interface PortalLayoutProps {
  children: React.ReactNode;
  params: Promise<{ vendor_id: string }>;
}

export default async function VendorPortalLayout({
  children,
  params,
}: PortalLayoutProps) {
  const { vendor_id } = await params;
  const session = await getCurrentSession("vendor");

  if (!session || session.role !== "vendor") {
    redirect("/login/vendor");
  }

  const requestedVendorId = decodeURIComponent(vendor_id);
  const assignedShopId = session.shopId;
  if (!assignedShopId) {
    redirect("/signup/vendor");
  }
  if (requestedVendorId !== assignedShopId) {
    redirect(
      `/login/vendor?error=unauthorized&required=vendor&next=${encodeURIComponent(
        `/portal/${encodeURIComponent(requestedVendorId)}/dashboard`
      )}`
    );
  }

  const shop = await resolveShopForSession({
    ...session,
    shopId: assignedShopId,
  });
  if (!shop) {
    notFound();
  }

  const park = await getFoodPark(shop.parkId);

  return (
    <VendorPortalShell shop={shop} parkName={park.name}>
      {children}
    </VendorPortalShell>
  );
}
