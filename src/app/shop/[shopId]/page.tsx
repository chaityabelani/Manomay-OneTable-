import { notFound, permanentRedirect } from "next/navigation";
import { getShopById } from "@/lib/data-service";

export const dynamic = "force-dynamic";

interface ShopPageProps {
  params: Promise<{ shopId: string }>;
}

export default async function ShopPage({ params }: ShopPageProps) {
  const { shopId } = await params;
  const shop = await getShopById(shopId);
  if (!shop) {
    notFound();
  }
  permanentRedirect(`/vendors/${encodeURIComponent(shop.slug || shop.id)}`);
}
