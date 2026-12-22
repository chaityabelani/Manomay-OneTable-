import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LegacyVendorRedirectPage() {
  const session = await getCurrentSession("vendor");
  if (!session || session.role !== "vendor") {
    redirect("/login/vendor");
  }
  if (!session.shopId) {
    redirect("/signup/vendor");
  }
  redirect(`/portal/${encodeURIComponent(session.shopId)}/dashboard`);
}
