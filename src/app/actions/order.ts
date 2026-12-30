"use server";

import { z } from "zod";
import { getCurrentSession } from "@/lib/auth";
import { clearSharedTab, createSplitOrderGroup } from "@/lib/data-service";
import type { OrderGroupDTO } from "@/types/manomay";

const OrderLineSchema = z.object({
  productId: z.string().min(1),
  shopId: z.string().min(1),
  shopName: z.string().min(1),
  stallNumber: z.string().min(1),
  name: z.string().min(1),
  price: z.number().positive(),
  quantity: z.number().int().positive(),
  isVeg: z.boolean(),
  estimatedPrepMinutes: z.number().int().positive().default(10),
  dinerName: z.string().optional(),
  modifierSummary: z.string().optional(),
  notes: z.string().optional(),
});

const CreateOrderSchema = z.object({
  parkId: z.string().min(1),
  tableNumber: z.string().min(1),
  sessionId: z.string().optional(),
  pickupMode: z.enum(["together", "as_ready"]).default("together"),
  settlementMode: z.enum(["single_host", "split_diner"]).default("single_host"),
  items: z.array(OrderLineSchema).min(1, "Cart cannot be empty"),
  paymentId: z.string().optional(),
  clearTabAfterOrder: z.boolean().optional(),
});

export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;

export async function createOrder(
  rawInput: CreateOrderInput
): Promise<{ ok: true; group: OrderGroupDTO } | { ok: false; error: string }> {
  const parsed = CreateOrderSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message || "Invalid order payload",
    };
  }

  const session = await getCurrentSession("customer");
  if (!session || session.role !== "customer") {
    return {
      ok: false,
      error: "Customer sign-in required to place an order.",
    };
  }

  try {
    const group = await createSplitOrderGroup({
      ...parsed.data,
      userId: session.userId,
      markPaid: true,
    });
    if (parsed.data.clearTabAfterOrder) {
      await clearSharedTab(parsed.data.parkId, parsed.data.tableNumber);
    }
    return { ok: true, group };
  } catch (err) {
    console.error("[createOrder] Error:", err);
    const message =
      err instanceof Error && err.message
        ? err.message
        : "Unable to dispatch split KOTs. Please retry.";
    return { ok: false, error: message };
  }
}
