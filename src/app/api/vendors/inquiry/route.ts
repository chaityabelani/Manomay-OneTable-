import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createVendorInquiry, getShopById } from "@/lib/data-service";

export const dynamic = "force-dynamic";

const InquirySchema = z.object({
  shopId: z.string().min(1),
  senderName: z.string().min(2, "Please enter your name."),
  senderEmail: z.string().email("Please enter a valid email address."),
  message: z.string().min(6, "Please include a short message (6+ chars)."),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = InquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid inquiry form." },
        { status: 400 }
      );
    }

    const shop = await getShopById(parsed.data.shopId);
    if (!shop) {
      return NextResponse.json({ error: "Vendor stall not found." }, { status: 404 });
    }

    const inquiry = await createVendorInquiry(parsed.data);
    return NextResponse.json({ ok: true, inquiry }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/vendors/inquiry]", err);
    return NextResponse.json(
      { error: "Unable to send inquiry right now." },
      { status: 500 }
    );
  }
}
