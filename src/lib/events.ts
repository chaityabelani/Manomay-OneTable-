import { EventEmitter } from "events";
import type { NotificationDTO } from "@/types/manomay";

declare global {
  // eslint-disable-next-line no-var
  var _manomayEvents: EventEmitter | undefined;
}

const emitter = global._manomayEvents ?? new EventEmitter();
emitter.setMaxListeners(100);
global._manomayEvents = emitter;

export type ManomayStreamEvent =
  | { type: "order_updated"; payload: NotificationDTO }
  | { type: "tab_updated"; payload: { parkId: string; tableNumber: string } }
  | { type: "heartbeat"; payload: { ts: string } };

export function emitManomayEvent(event: ManomayStreamEvent): void {
  emitter.emit("manomay:event", event);
}

export function subscribeManomayEvents(
  listener: (event: ManomayStreamEvent) => void
): () => void {
  emitter.on("manomay:event", listener);
  return () => {
    emitter.off("manomay:event", listener);
  };
}
