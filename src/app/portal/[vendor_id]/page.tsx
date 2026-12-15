import { redirect } from "next/navigation";

export default async function PortalRootPage({
  params,
}: {
  params: Promise<{ vendor_id: string }>;
}) {
  const { vendor_id } = await params;
  redirect(`/portal/${encodeURIComponent(vendor_id)}/dashboard`);
}
