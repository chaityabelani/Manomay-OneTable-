import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LegacyVendorRedirectPage() {
  const session = await getCurrentSession("vendor");
  if (!session || session.role !== "vendor") {
    redirect("/login/vendor");
  }
  const shopId = session.shopId || "stall-03";
  redirect(`/portal/${encodeURIComponent(shopId)}/dashboard`);
}
