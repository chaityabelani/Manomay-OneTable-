import { NextRequest } from "next/server";
import { ensureSupabasePool } from "@/lib/data-service";
import { subscribeManomayEvents, type ManomayStreamEvent } from "@/lib/events";
import { normalizeTableCode } from "@/lib/table-session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const tableFilter = req.nextUrl.searchParams.get("table")
    ? normalizeTableCode(req.nextUrl.searchParams.get("table"))
    : null;

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const seenNotifIds = new Set<string>();
      let lastCheckedIso = new Date(Date.now() - 10_000).toISOString();

      const send = (event: ManomayStreamEvent) => {
        if (event.type === "order_updated") {
          if (tableFilter && event.payload.tableNumber !== tableFilter) {
            return;
          }
          if (seenNotifIds.has(event.payload.id)) {
            return;
          }
          seenNotifIds.add(event.payload.id);
        }
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
          );
        } catch {
          // Stream closed
        }
      };

      send({ type: "heartbeat", payload: { ts: new Date().toISOString() } });
      const unsubscribe = subscribeManomayEvents(send);

      // Cross-lambda Supabase notifications poll so SSE works across Vercel instances
      const dbPoll = setInterval(async () => {
        try {
          const pool = await ensureSupabasePool();
          if (!pool) return;
          const { rows } = tableFilter
            ? await pool.query(
                "SELECT * FROM notifications WHERE table_number = $1 AND created_at > $2 ORDER BY created_at ASC LIMIT 20",
                [tableFilter, lastCheckedIso]
              )
            : await pool.query(
                "SELECT * FROM notifications WHERE created_at > $1 ORDER BY created_at ASC LIMIT 20",
                [lastCheckedIso]
              );
          for (const r of rows) {
            const createdAt = new Date(String(r.created_at)).toISOString();
            if (createdAt > lastCheckedIso) lastCheckedIso = createdAt;
            send({
              type: "order_updated",
              payload: {
                id: String(r.id),
                parkId: String(r.park_id),
                tableNumber: String(r.table_number),
                orderId: String(r.order_id),
                kotCode: String(r.kot_code),
                shopName: String(r.shop_name),
                stallNumber: String(r.stall_number),
                status: r.status,
                message: String(r.message),
                createdAt,
              },
            });
          }
        } catch {
          // Keep stream alive
        }
      }, 2500);

      const keepalive = setInterval(() => {
        send({ type: "heartbeat", payload: { ts: new Date().toISOString() } });
      }, 20_000);

      req.signal.addEventListener("abort", () => {
        clearInterval(dbPoll);
        clearInterval(keepalive);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Ignore already closed
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
