import { NextResponse } from "next/server";
import { ensureSupabasePool, getLastSupabaseError } from "@/lib/data-service";
import { isSupabaseDbConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  let supabaseConnected = false;
  if (isSupabaseDbConfigured()) {
    const pool = await ensureSupabasePool();
    supabaseConnected = Boolean(pool);
  }

  return NextResponse.json({
    ok: true,
    service: "manomay-onetable",
    mode: supabaseConnected ? "supabase-postgres" : "demo-memory",
    supabaseConfigured: isSupabaseDbConfigured(),
    supabaseConnected,
    supabaseError: supabaseConnected ? null : getLastSupabaseError(),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    razorpayConfigured: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET),
    ts: new Date().toISOString(),
  });
}
