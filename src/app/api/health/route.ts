import { NextResponse } from "next/server";
import { ensureSupabasePool, getLastSupabaseError } from "@/lib/data-service";
import { isSupabaseDbConfigured } from "@/lib/db";
import { checkSupabaseAuthHealth } from "@/lib/supabase-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const [pool, authHealth] = await Promise.all([
    isSupabaseDbConfigured() ? ensureSupabasePool() : Promise.resolve(null),
    checkSupabaseAuthHealth(),
  ]);
  const supabaseConnected = Boolean(pool);

  return NextResponse.json({
    ok: true,
    service: "manomay-onetable",
    mode: supabaseConnected ? "supabase-postgres" : "demo-memory",
    supabaseConfigured: isSupabaseDbConfigured() || authHealth.configured,
    supabaseConnected,
    supabaseAuthConfigured: authHealth.configured,
    supabaseAuthConnected: authHealth.connected,
    supabaseProjectRef: authHealth.projectRef,
    supabaseError: supabaseConnected ? null : getLastSupabaseError(),
    supabaseAuthError: authHealth.error,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    razorpayConfigured: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET),
    ts: new Date().toISOString(),
  });
}
