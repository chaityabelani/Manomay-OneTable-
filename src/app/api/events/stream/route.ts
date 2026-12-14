import { NextRequest } from "next/server";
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
      const send = (event: ManomayStreamEvent) => {
        if (
          tableFilter &&
          event.type === "order_updated" &&
          event.payload.tableNumber !== tableFilter
        ) {
          return;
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

      const keepalive = setInterval(() => {
        send({ type: "heartbeat", payload: { ts: new Date().toISOString() } });
      }, 20_000);

      req.signal.addEventListener("abort", () => {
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
