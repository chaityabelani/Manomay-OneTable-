import { NextResponse } from "next/server";
import { isMongoConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "manomay-onetable",
    mode: isMongoConfigured() ? "mongodb" : "demo-memory",
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    razorpayConfigured: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET),
    ts: new Date().toISOString(),
  });
}
