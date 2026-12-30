import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import {
  ensureSupabasePool,
  getMemoryStore,
  getShopById,
  hydrateOrdersFromStorage,
} from "@/lib/data-service";
import { subscribeManomayEvents, type ManomayStreamEvent } from "@/lib/events";
import { normalizeTableCode } from "@/lib/table-session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Close gracefully at 50s so EventSource auto-reconnects without hitting Vercel's 300s timeout
const STREAM_MAX_LIFETIME_MS = 50_000;

export async function GET(req: NextRequest) {
  const tableFilter = req.nextUrl.searchParams.get("table")
    ? normalizeTableCode(req.nextUrl.searchParams.get("table"))
    : null;
  const parkIdFilter = req.nextUrl.searchParams.get("parkId")?.trim() || null;
  const shopIdFilter = req.nextUrl.searchParams.get("shopId")?.trim() || null;
  const isBoardStream = req.nextUrl.searchParams.get("board") === "1";

  const auth = await requireRole(
    shopIdFilter ? ["vendor", "super-admin"] : ["customer", "super-admin"]
  );
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (
    shopIdFilter &&
    auth.session.role === "vendor" &&
    auth.session.shopId !== shopIdFilter
  ) {
    return NextResponse.json(
      { error: "Forbidden: cannot subscribe to another vendor's order stream." },
      { status: 403 }
    );
  }

  const targetShop = shopIdFilter ? await getShopById(shopIdFilter) : null;
  const customerUserId =
    auth.session.role === "customer" && !isBoardStream
      ? auth.session.userId
      : null;

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      let polling = false;
      const seenNotifIds = new Set<string>();
      let lastCheckedIso = new Date(Date.now() - 10_000).toISOString();

      const enqueueSafe = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      const send = (event: ManomayStreamEvent) => {
        if (event.type === "order_updated") {
          if (parkIdFilter && event.payload.parkId !== parkIdFilter) {
            return;
          }
          if (tableFilter && event.payload.tableNumber !== tableFilter) {
            return;
          }
          if (customerUserId && event.payload.userId !== customerUserId) {
            return;
          }
          if (shopIdFilter) {
            if (event.payload.shopId && event.payload.shopId !== shopIdFilter) {
              return;
            }
            if (
              !event.payload.shopId &&
              targetShop &&
              event.payload.shopName !== targetShop.name &&
              event.payload.stallNumber !== targetShop.stallNumber
            ) {
              return;
            }
          }
          if (seenNotifIds.has(event.payload.id)) {
            return;
          }
          seenNotifIds.add(event.payload.id);
        }
        enqueueSafe(`data: ${JSON.stringify(event)}\n\n`);
      };

      // Hint fast EventSource reconnect after graceful close
      enqueueSafe("retry: 1500\n\n");
      send({ type: "heartbeat", payload: { ts: new Date().toISOString() } });
      const unsubscribe = subscribeManomayEvents(send);

      const dbPoll = setInterval(async () => {
        if (closed || polling) return;
        polling = true;
        try {
          const pool = await ensureSupabasePool();
          if (pool) {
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
          } else {
            // Cross-lambda real-time sync via Supabase Storage orders.json
            await hydrateOrdersFromStorage(true);
            const recent = [...getMemoryStore().notifications]
              .filter(
                (n) =>
                  n.createdAt >= lastCheckedIso && !seenNotifIds.has(n.id)
              )
              .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
            for (const n of recent) {
              if (n.createdAt > lastCheckedIso) lastCheckedIso = n.createdAt;
              send({ type: "order_updated", payload: n });
            }
          }
        } catch {
          // Keep stream alive
        } finally {
          polling = false;
        }
      }, 2000);

      const keepalive = setInterval(() => {
        send({ type: "heartbeat", payload: { ts: new Date().toISOString() } });
      }, 15_000);

      const cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(dbPoll);
        clearInterval(keepalive);
        clearTimeout(recycleTimer);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      };

      const recycleTimer = setTimeout(cleanup, STREAM_MAX_LIFETIME_MS);
      req.signal.addEventListener("abort", cleanup);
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
