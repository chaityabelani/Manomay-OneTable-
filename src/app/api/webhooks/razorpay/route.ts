import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { markOrderGroupPaymentStatus } from "@/lib/data-service";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature");
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

  if (!secret) {
    return NextResponse.json(
      { error: "Razorpay webhook secret not configured" },
      { status: 503 }
    );
  }
  if (!signature) {
    return NextResponse.json(
      { error: "Missing Razorpay signature" },
      { status: 401 }
    );
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Invalid Razorpay signature" }, { status: 401 });
  }

  try {
    const payload = JSON.parse(rawBody);
    const event = payload.event as string | undefined;
    const paymentEntity = payload?.payload?.payment?.entity;
    const orderGroupId = paymentEntity?.notes?.orderGroupId || payload?.orderGroupId;
    const receiptCode = paymentEntity?.notes?.receiptCode || payload?.receiptCode;
    const paymentId = paymentEntity?.id || payload?.paymentId || `pay_${Date.now()}`;

    if (event === "payment.failed") {
      await markOrderGroupPaymentStatus({
        orderGroupId,
        receiptCode,
        paymentStatus: "failed",
        paymentId,
      });
    } else {
      await markOrderGroupPaymentStatus({
        orderGroupId,
        receiptCode,
        paymentStatus: "paid",
        paymentId,
      });
    }

    return NextResponse.json({ ok: true, paymentId });
  } catch (err) {
    console.error("[Razorpay Webhook]", err);
    return NextResponse.json({ error: "Malformed webhook payload" }, { status: 400 });
  }
}
