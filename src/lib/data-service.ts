import { connectDB } from "@/lib/db";
import {
  DEFAULT_PARK_ID,
  SEED_NOTIFICATIONS,
  SEED_ORDER_GROUPS,
  SEED_ORDERS,
  SEED_PARK,
  SEED_PRODUCTS,
  SEED_SHOPS,
} from "@/lib/seed";
import { emitManomayEvent } from "@/lib/events";
import { normalizeTableCode, verifyTableToken } from "@/lib/table-session";
import {
  FoodParkModel,
  NotificationModel,
  OrderGroupModel,
  OrderModel,
  ProductModel,
  ShopModel,
  TableSessionModel,
} from "@/models";
import type {
  FoodParkDTO,
  NotificationDTO,
  OrderDTO,
  OrderGroupDTO,
  OrderLineItem,
  OrderStatus,
  PaymentStatus,
  PickupMode,
  ProductDTO,
  SettlementMode,
  SharedTabItem,
  ShopDTO,
  TableSessionDTO,
} from "@/types/manomay";

interface MemoryStore {
  seeded: boolean;
  parks: FoodParkDTO[];
  shops: ShopDTO[];
  products: ProductDTO[];
  orderGroups: OrderGroupDTO[];
  orders: OrderDTO[];
  tableSessions: TableSessionDTO[];
  notifications: NotificationDTO[];
  receiptSeq: number;
}

declare global {
  // eslint-disable-next-line no-var
  var _manomayMemory: MemoryStore | undefined;
}

function getMemoryStore(): MemoryStore {
  if (!global._manomayMemory) {
    global._manomayMemory = {
      seeded: true,
      parks: [{ ...SEED_PARK }],
      shops: SEED_SHOPS.map((s) => ({ ...s })),
      products: SEED_PRODUCTS.map((p) => ({ ...p })),
      orderGroups: SEED_ORDER_GROUPS.map((g) => ({ ...g })),
      orders: SEED_ORDERS.map((o) => ({ ...o, items: [...o.items] })),
      tableSessions: [],
      notifications: SEED_NOTIFICATIONS.map((n) => ({ ...n })),
      receiptSeq: 411,
    };
  }
  return global._manomayMemory;
}

let mongoSeeded = false;

export async function ensureSeeded(): Promise<boolean> {
  const db = await connectDB();
  if (!db) return false;

  if (mongoSeeded) return true;
  const parkCount = await FoodParkModel.countDocuments();
  if (parkCount === 0) {
    await FoodParkModel.create({ _id: SEED_PARK.id, ...SEED_PARK });
    await ShopModel.insertMany(SEED_SHOPS.map((s) => ({ _id: s.id, ...s })));
    await ProductModel.insertMany(SEED_PRODUCTS.map((p) => ({ _id: p.id, ...p })));
    await OrderGroupModel.insertMany(SEED_ORDER_GROUPS.map((g) => ({ _id: g.id, ...g })));
    await OrderModel.insertMany(SEED_ORDERS.map((o) => ({ _id: o.id, ...o })));
    await NotificationModel.insertMany(SEED_NOTIFICATIONS.map((n) => ({ _id: n.id, ...n })));
  }
  mongoSeeded = true;
  return true;
}

function docToPark(doc: Record<string, unknown>): FoodParkDTO {
  return {
    id: String(doc._id),
    slug: String(doc.slug),
    name: String(doc.name),
    city: String(doc.city),
    address: String(doc.address),
    gstNumber: String(doc.gstNumber),
    platformFeePct: Number(doc.platformFeePct ?? 2.5),
    activeTables: Number(doc.activeTables ?? 24),
  };
}

function docToShop(doc: Record<string, unknown>): ShopDTO {
  return {
    id: String(doc._id),
    parkId: String(doc.parkId),
    stallNumber: String(doc.stallNumber),
    name: String(doc.name),
    cuisine: String(doc.cuisine),
    tagline: String(doc.tagline ?? ""),
    isVegOnly: Boolean(doc.isVegOnly),
    isOpen: Boolean(doc.isOpen),
    rushMinutesOffset: Number(doc.rushMinutesOffset ?? 0),
    rating: Number(doc.rating ?? 4.6),
    commissionPct: Number(doc.commissionPct ?? 8),
  };
}

function docToProduct(doc: Record<string, unknown>): ProductDTO {
  return {
    id: String(doc._id),
    parkId: String(doc.parkId),
    shopId: String(doc.shopId),
    name: String(doc.name),
    description: String(doc.description ?? ""),
    category: String(doc.category),
    price: Number(doc.price),
    isVeg: Boolean(doc.isVeg),
    isAvailable: Boolean(doc.isAvailable ?? true),
    estimatedPrepMinutes: Number(doc.estimatedPrepMinutes ?? 10),
    spiceLevel: (doc.spiceLevel as ProductDTO["spiceLevel"]) ?? "medium",
    isJainAvailable: Boolean(doc.isJainAvailable),
    modifiers: Array.isArray(doc.modifiers)
      ? (doc.modifiers as ProductDTO["modifiers"])
      : [],
    tags: Array.isArray(doc.tags) ? (doc.tags as string[]) : [],
    verifiedByVendor: Boolean(doc.verifiedByVendor ?? true),
  };
}

function docToOrder(doc: Record<string, unknown>): OrderDTO {
  return {
    id: String(doc._id),
    kotCode: String(doc.kotCode),
    orderGroupId: String(doc.orderGroupId),
    receiptCode: String(doc.receiptCode),
    parkId: String(doc.parkId),
    shopId: String(doc.shopId),
    shopName: String(doc.shopName),
    stallNumber: String(doc.stallNumber),
    tableNumber: String(doc.tableNumber),
    sessionId: doc.sessionId ? String(doc.sessionId) : undefined,
    items: (doc.items as OrderLineItem[]) ?? [],
    subtotal: Number(doc.subtotal),
    gstAmount: Number(doc.gstAmount),
    platformFee: Number(doc.platformFee),
    totalAmount: Number(doc.totalAmount),
    status: doc.status as OrderStatus,
    paymentStatus: doc.paymentStatus as PaymentStatus,
    paymentId: doc.paymentId ? String(doc.paymentId) : undefined,
    pickupMode: (doc.pickupMode as PickupMode) ?? "together",
    estimatedReadyMinutes: Number(doc.estimatedReadyMinutes ?? 10),
    fireDelayMinutes: Number(doc.fireDelayMinutes ?? 0),
    fireAt: doc.fireAt ? new Date(String(doc.fireAt)).toISOString() : new Date().toISOString(),
    createdAt: doc.createdAt ? new Date(String(doc.createdAt)).toISOString() : new Date().toISOString(),
    updatedAt: doc.updatedAt ? new Date(String(doc.updatedAt)).toISOString() : new Date().toISOString(),
  };
}

function docToOrderGroup(doc: Record<string, unknown>): OrderGroupDTO {
  return {
    id: String(doc._id),
    receiptCode: String(doc.receiptCode),
    parkId: String(doc.parkId),
    tableNumber: String(doc.tableNumber),
    sessionId: doc.sessionId ? String(doc.sessionId) : undefined,
    dinerNames: Array.isArray(doc.dinerNames) ? (doc.dinerNames as string[]) : [],
    pickupMode: (doc.pickupMode as PickupMode) ?? "together",
    settlementMode: (doc.settlementMode as SettlementMode) ?? "single_host",
    subtotal: Number(doc.subtotal),
    gstAmount: Number(doc.gstAmount),
    platformFee: Number(doc.platformFee),
    grandTotal: Number(doc.grandTotal),
    paymentStatus: doc.paymentStatus as PaymentStatus,
    paymentId: doc.paymentId ? String(doc.paymentId) : undefined,
    orderIds: Array.isArray(doc.orderIds) ? (doc.orderIds as string[]) : [],
    createdAt: doc.createdAt ? new Date(String(doc.createdAt)).toISOString() : new Date().toISOString(),
  };
}

export async function getFoodPark(parkId = DEFAULT_PARK_ID): Promise<FoodParkDTO> {
  const hasDb = await ensureSeeded();
  if (hasDb) {
    const doc = (await FoodParkModel.findById(parkId).lean()) as Record<string, unknown> | null;
    if (doc) return docToPark(doc);
  }
  const mem = getMemoryStore();
  return mem.parks.find((p) => p.id === parkId) ?? mem.parks[0];
}

export async function listShops(parkId = DEFAULT_PARK_ID): Promise<ShopDTO[]> {
  const hasDb = await ensureSeeded();
  if (hasDb) {
    const docs = (await ShopModel.find({ parkId }).sort({ stallNumber: 1 }).lean()) as Record<
      string,
      unknown
    >[];
    return docs.map(docToShop);
  }
  return getMemoryStore()
    .shops.filter((s) => s.parkId === parkId)
    .sort((a, b) => a.stallNumber.localeCompare(b.stallNumber));
}

export async function getShopById(shopId: string): Promise<ShopDTO | null> {
  const hasDb = await ensureSeeded();
  if (hasDb) {
    const doc = (await ShopModel.findById(shopId).lean()) as Record<string, unknown> | null;
    return doc ? docToShop(doc) : null;
  }
  return getMemoryStore().shops.find((s) => s.id === shopId) ?? null;
}

export async function listProducts(filters?: {
  parkId?: string;
  shopId?: string;
  vegOnly?: boolean;
  includeUnavailable?: boolean;
}): Promise<ProductDTO[]> {
  const parkId = filters?.parkId ?? DEFAULT_PARK_ID;
  const hasDb = await ensureSeeded();
  let items: ProductDTO[];
  if (hasDb) {
    const query: Record<string, unknown> = { parkId };
    if (filters?.shopId) query.shopId = filters.shopId;
    if (filters?.vegOnly) query.isVeg = true;
    if (!filters?.includeUnavailable) query.isAvailable = true;
    const docs = (await ProductModel.find(query).lean()) as Record<string, unknown>[];
    items = docs.map(docToProduct);
  } else {
    items = getMemoryStore().products.filter((p) => {
      if (p.parkId !== parkId) return false;
      if (filters?.shopId && p.shopId !== filters.shopId) return false;
      if (filters?.vegOnly && !p.isVeg) return false;
      if (!filters?.includeUnavailable && !p.isAvailable) return false;
      return true;
    });
  }
  return items;
}

export async function toggleProductAvailability(
  productId: string,
  isAvailable: boolean
): Promise<ProductDTO | null> {
  const hasDb = await ensureSeeded();
  if (hasDb) {
    const doc = (await ProductModel.findByIdAndUpdate(
      productId,
      { isAvailable },
      { new: true }
    ).lean()) as Record<string, unknown> | null;
    return doc ? docToProduct(doc) : null;
  }
  const prod = getMemoryStore().products.find((p) => p.id === productId);
  if (!prod) return null;
  prod.isAvailable = isAvailable;
  return { ...prod };
}

export async function toggleProductVeg(
  productId: string,
  isVeg: boolean
): Promise<ProductDTO | null> {
  const hasDb = await ensureSeeded();
  if (hasDb) {
    const doc = (await ProductModel.findByIdAndUpdate(
      productId,
      { isVeg, verifiedByVendor: true },
      { new: true }
    ).lean()) as Record<string, unknown> | null;
    return doc ? docToProduct(doc) : null;
  }
  const prod = getMemoryStore().products.find((p) => p.id === productId);
  if (!prod) return null;
  prod.isVeg = isVeg;
  prod.verifiedByVendor = true;
  return { ...prod };
}

export async function setShopRushOffset(
  shopId: string,
  rushMinutesOffset: number
): Promise<ShopDTO | null> {
  const clamped = Math.max(0, Math.min(30, Math.round(rushMinutesOffset)));
  const hasDb = await ensureSeeded();
  if (hasDb) {
    const doc = (await ShopModel.findByIdAndUpdate(
      shopId,
      { rushMinutesOffset: clamped },
      { new: true }
    ).lean()) as Record<string, unknown> | null;
    return doc ? docToShop(doc) : null;
  }
  const shop = getMemoryStore().shops.find((s) => s.id === shopId);
  if (!shop) return null;
  shop.rushMinutesOffset = clamped;
  return { ...shop };
}

export async function publishVerifiedProducts(
  shopId: string,
  items: Array<{
    name: string;
    description?: string;
    category: string;
    price: number;
    isVeg: boolean;
    isAvailable: boolean;
    estimatedPrepMinutes: number;
    spiceLevel?: "mild" | "medium" | "spicy";
    isJainAvailable?: boolean;
    modifiers?: Array<{ name: string; options: string[] }>;
  }>
): Promise<ProductDTO[]> {
  const shop = await getShopById(shopId);
  const parkId = shop?.parkId ?? DEFAULT_PARK_ID;
  const created: ProductDTO[] = items.map((item, idx) => ({
    id: `prod-scan-${Date.now()}-${idx}`,
    parkId,
    shopId,
    name: item.name,
    description: item.description || "Verified directly from stall menu board.",
    category: item.category || "Menu Board",
    price: item.price,
    isVeg: item.isVeg,
    isAvailable: item.isAvailable,
    estimatedPrepMinutes: item.estimatedPrepMinutes || 10,
    spiceLevel: item.spiceLevel ?? "medium",
    isJainAvailable: Boolean(item.isJainAvailable),
    modifiers: item.modifiers ?? [],
    tags: [item.category.toLowerCase(), item.isVeg ? "veg" : "non-veg", "verified"],
    verifiedByVendor: true,
  }));

  const hasDb = await ensureSeeded();
  if (hasDb) {
    await ProductModel.insertMany(created.map((p) => ({ _id: p.id, ...p })));
  } else {
    getMemoryStore().products.unshift(...created);
  }
  return created;
}

export async function resolveOrCreateTableSession(params: {
  parkId?: string;
  table?: string;
  token?: string;
}): Promise<TableSessionDTO> {
  let parkId = params.parkId || DEFAULT_PARK_ID;
  let tableNumber = normalizeTableCode(params.table);
  let verified = false;

  if (params.token) {
    const check = verifyTableToken(params.token);
    if (check.valid && check.parkId && check.tableNumber) {
      parkId = check.parkId;
      tableNumber = check.tableNumber;
      verified = true;
    }
  }

  const sessionId = `sess-${parkId}-${tableNumber}`.toLowerCase();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 6).toISOString();
  const hasDb = await ensureSeeded();

  if (hasDb) {
    const existing = (await TableSessionModel.findById(sessionId).lean()) as Record<
      string,
      unknown
    > | null;
    if (existing) {
      if (verified && !existing.verified) {
        await TableSessionModel.findByIdAndUpdate(sessionId, {
          verified: true,
          token: params.token,
          expiresAt: new Date(expiresAt),
        });
      }
      return {
        id: String(existing._id),
        parkId: String(existing.parkId),
        tableNumber: String(existing.tableNumber),
        verified: verified || Boolean(existing.verified),
        token: params.token ?? (existing.token ? String(existing.token) : undefined),
        sharedTab: (existing.sharedTab as SharedTabItem[]) ?? [],
        expiresAt: new Date(String(existing.expiresAt)).toISOString(),
        createdAt: existing.createdAt
          ? new Date(String(existing.createdAt)).toISOString()
          : new Date().toISOString(),
      };
    }

    const createdDoc = {
      _id: sessionId,
      parkId,
      tableNumber,
      verified,
      token: params.token,
      sharedTab: [],
      expiresAt: new Date(expiresAt),
    };
    await TableSessionModel.create(createdDoc);
    return {
      id: sessionId,
      parkId,
      tableNumber,
      verified,
      token: params.token,
      sharedTab: [],
      expiresAt,
      createdAt: new Date().toISOString(),
    };
  }

  const mem = getMemoryStore();
  let existing = mem.tableSessions.find((s) => s.id === sessionId);
  if (!existing) {
    existing = {
      id: sessionId,
      parkId,
      tableNumber,
      verified,
      token: params.token,
      sharedTab: [],
      expiresAt,
      createdAt: new Date().toISOString(),
    };
    mem.tableSessions.push(existing);
  } else if (verified && !existing.verified) {
    existing.verified = true;
    existing.token = params.token;
    existing.expiresAt = expiresAt;
  }
  return { ...existing, sharedTab: [...existing.sharedTab] };
}

export async function addItemToSharedTab(params: {
  parkId: string;
  tableNumber: string;
  item: Omit<SharedTabItem, "id">;
}): Promise<TableSessionDTO> {
  const session = await resolveOrCreateTableSession({
    parkId: params.parkId,
    table: params.tableNumber,
  });
  const tabItem: SharedTabItem = {
    ...params.item,
    id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  };

  const hasDb = await ensureSeeded();
  if (hasDb) {
    const updated = (await TableSessionModel.findByIdAndUpdate(
      session.id,
      { $push: { sharedTab: tabItem } },
      { new: true }
    ).lean()) as Record<string, unknown> | null;
    emitManomayEvent({
      type: "tab_updated",
      payload: { parkId: params.parkId, tableNumber: session.tableNumber },
    });
    return {
      ...session,
      sharedTab: (updated?.sharedTab as SharedTabItem[]) ?? [tabItem],
    };
  }

  const mem = getMemoryStore();
  const target = mem.tableSessions.find((s) => s.id === session.id);
  if (target) {
    target.sharedTab.push(tabItem);
  }
  emitManomayEvent({
    type: "tab_updated",
    payload: { parkId: params.parkId, tableNumber: session.tableNumber },
  });
  return {
    ...session,
    sharedTab: target ? [...target.sharedTab] : [tabItem],
  };
}

export async function clearSharedTab(parkId: string, tableNumber: string): Promise<void> {
  const normalized = normalizeTableCode(tableNumber);
  const sessionId = `sess-${parkId}-${normalized}`.toLowerCase();
  const hasDb = await ensureSeeded();
  if (hasDb) {
    await TableSessionModel.findByIdAndUpdate(sessionId, { sharedTab: [] });
  } else {
    const target = getMemoryStore().tableSessions.find((s) => s.id === sessionId);
    if (target) target.sharedTab = [];
  }
}

export async function createSplitOrderGroup(input: {
  parkId: string;
  tableNumber: string;
  sessionId?: string;
  pickupMode: PickupMode;
  settlementMode: SettlementMode;
  items: OrderLineItem[];
  paymentId?: string;
  markPaid?: boolean;
}): Promise<OrderGroupDTO> {
  const normalizedTable = normalizeTableCode(input.tableNumber);
  const park = await getFoodPark(input.parkId);
  const shops = await listShops(input.parkId);
  const shopMap = new Map(shops.map((s) => [s.id, s]));

  // Partition lines by shopId (Atomic Order Splitting)
  const grouped = new Map<string, OrderLineItem[]>();
  for (const line of input.items) {
    const list = grouped.get(line.shopId) ?? [];
    list.push(line);
    grouped.set(line.shopId, list);
  }

  // Compute max prep window across all stalls for PrepSync
  const shopPrepTimes = new Map<string, number>();
  let maxParkPrep = 0;
  for (const [shopId, lines] of grouped.entries()) {
    const shop = shopMap.get(shopId);
    const rushOffset = shop?.rushMinutesOffset ?? 0;
    const stallMax =
      Math.max(...lines.map((l) => l.estimatedPrepMinutes || 8)) + rushOffset;
    shopPrepTimes.set(shopId, stallMax);
    if (stallMax > maxParkPrep) maxParkPrep = stallMax;
  }

  const hasDb = await ensureSeeded();
  const mem = getMemoryStore();
  let seqNum = mem.receiptSeq++;
  if (hasDb) {
    const existingCount = await OrderGroupModel.countDocuments();
    seqNum = 409 + existingCount + 1;
  }
  const receiptCode = `#MNM-${seqNum}`;
  const groupId = `grp-mnm-${seqNum}-${Date.now().toString(36)}`;
  const now = Date.now();
  const nowIso = new Date(now).toISOString();

  const paymentStatus: PaymentStatus = input.markPaid ? "paid" : "pending";
  const paymentId = input.paymentId || (input.markPaid ? `pay_upi_${seqNum}` : undefined);

  const orders: OrderDTO[] = [];
  let totalSubtotal = 0;
  let totalGst = 0;
  let totalPlatformFee = 0;

  let suffixIdx = 0;
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  for (const [shopId, lines] of grouped.entries()) {
    const shop = shopMap.get(shopId);
    const subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
    const gstAmount = Math.round(subtotal * 0.05);
    const platformFee = Math.max(1, Math.round(subtotal * (park.platformFeePct / 100)));
    const totalAmount = subtotal + gstAmount + platformFee;

    totalSubtotal += subtotal;
    totalGst += gstAmount;
    totalPlatformFee += platformFee;

    const stallPrep = shopPrepTimes.get(shopId) ?? 10;
    // PrepSync: if pickupMode === 'together', delay faster counters so hot food finishes simultaneously
    const fireDelayMinutes =
      input.pickupMode === "together" ? Math.max(0, maxParkPrep - stallPrep) : 0;
    const fireAt = new Date(now + fireDelayMinutes * 60_000).toISOString();
    const estimatedReadyMinutes =
      input.pickupMode === "together" ? maxParkPrep : stallPrep;

    const suffix = letters[suffixIdx % letters.length];
    suffixIdx++;
    const kotCode = `KOT-${seqNum}${suffix}`;

    const order: OrderDTO = {
      id: `ord-${seqNum}-${suffix.toLowerCase()}-${Date.now().toString(36)}`,
      kotCode,
      orderGroupId: groupId,
      receiptCode,
      parkId: input.parkId,
      shopId,
      shopName: shop?.name ?? lines[0].shopName,
      stallNumber: shop?.stallNumber ?? lines[0].stallNumber,
      tableNumber: normalizedTable,
      sessionId: input.sessionId,
      items: lines,
      subtotal,
      gstAmount,
      platformFee,
      totalAmount,
      status: "placed",
      paymentStatus,
      paymentId,
      pickupMode: input.pickupMode,
      estimatedReadyMinutes,
      fireDelayMinutes,
      fireAt,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    orders.push(order);
  }

  const dinerNames = Array.from(
    new Set(input.items.map((i) => i.dinerName?.trim()).filter(Boolean) as string[])
  );

  const group: OrderGroupDTO = {
    id: groupId,
    receiptCode,
    parkId: input.parkId,
    tableNumber: normalizedTable,
    sessionId: input.sessionId,
    dinerNames: dinerNames.length > 0 ? dinerNames : ["Table Host"],
    pickupMode: input.pickupMode,
    settlementMode: input.settlementMode,
    subtotal: totalSubtotal,
    gstAmount: totalGst,
    platformFee: totalPlatformFee,
    grandTotal: totalSubtotal + totalGst + totalPlatformFee,
    paymentStatus,
    paymentId,
    orderIds: orders.map((o) => o.id),
    orders,
    createdAt: nowIso,
  };

  if (hasDb) {
    await OrderGroupModel.create({ _id: group.id, ...group });
    await OrderModel.insertMany(orders.map((o) => ({ _id: o.id, ...o })));
  } else {
    mem.orderGroups.unshift(group);
    mem.orders.unshift(...orders);
  }

  // Emit placed notifications for KDS & listeners
  for (const ord of orders) {
    const notif: NotificationDTO = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      parkId: ord.parkId,
      tableNumber: ord.tableNumber,
      orderId: ord.id,
      kotCode: ord.kotCode,
      shopName: ord.shopName,
      stallNumber: ord.stallNumber,
      status: "placed",
      message: `${ord.kotCode} dispatched to ${ord.stallNumber} · ${ord.shopName}`,
      createdAt: nowIso,
    };
    if (hasDb) {
      await NotificationModel.create({ _id: notif.id, ...notif });
    } else {
      mem.notifications.unshift(notif);
    }
    emitManomayEvent({ type: "order_updated", payload: notif });
  }

  return group;
}

export async function getOrderGroupWithOrders(
  groupIdOrReceipt: string
): Promise<OrderGroupDTO | null> {
  const hasDb = await ensureSeeded();
  if (hasDb) {
    const doc = (await OrderGroupModel.findOne({
      $or: [{ _id: groupIdOrReceipt }, { receiptCode: groupIdOrReceipt }],
    }).lean()) as Record<string, unknown> | null;
    if (!doc) return null;
    const group = docToOrderGroup(doc);
    const orderDocs = (await OrderModel.find({ orderGroupId: group.id }).lean()) as Record<
      string,
      unknown
    >[];
    group.orders = orderDocs.map(docToOrder);
    return group;
  }

  const mem = getMemoryStore();
  const group = mem.orderGroups.find(
    (g) => g.id === groupIdOrReceipt || g.receiptCode === groupIdOrReceipt
  );
  if (!group) return null;
  const orders = mem.orders.filter((o) => o.orderGroupId === group.id);
  return { ...group, orders };
}

export async function listOrders(filters?: {
  parkId?: string;
  shopId?: string;
  tableNumber?: string;
}): Promise<OrderDTO[]> {
  const parkId = filters?.parkId ?? DEFAULT_PARK_ID;
  const hasDb = await ensureSeeded();
  if (hasDb) {
    const q: Record<string, unknown> = { parkId };
    if (filters?.shopId && filters.shopId !== "all") q.shopId = filters.shopId;
    if (filters?.tableNumber) q.tableNumber = normalizeTableCode(filters.tableNumber);
    const docs = (await OrderModel.find(q).sort({ createdAt: -1 }).limit(100).lean()) as Record<
      string,
      unknown
    >[];
    return docs.map(docToOrder);
  }
  return getMemoryStore().orders.filter((o) => {
    if (o.parkId !== parkId) return false;
    if (filters?.shopId && filters.shopId !== "all" && o.shopId !== filters.shopId) return false;
    if (
      filters?.tableNumber &&
      o.tableNumber !== normalizeTableCode(filters.tableNumber)
    ) {
      return false;
    }
    return true;
  });
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus
): Promise<OrderDTO | null> {
  const nowIso = new Date().toISOString();
  const hasDb = await ensureSeeded();
  let updated: OrderDTO | null = null;

  if (hasDb) {
    const doc = (await OrderModel.findByIdAndUpdate(
      orderId,
      { status, updatedAt: new Date(nowIso) },
      { new: true }
    ).lean()) as Record<string, unknown> | null;
    if (doc) updated = docToOrder(doc);
  } else {
    const ord = getMemoryStore().orders.find((o) => o.id === orderId);
    if (ord) {
      ord.status = status;
      ord.updatedAt = nowIso;
      updated = { ...ord };
    }
  }

  if (updated) {
    const labelMap: Record<OrderStatus, string> = {
      placed: "received by counter",
      preparing: "now firing on the line",
      ready: "READY for pickup at counter",
      delivered: "picked up & completed",
    };
    const notif: NotificationDTO = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      parkId: updated.parkId,
      tableNumber: updated.tableNumber,
      orderId: updated.id,
      kotCode: updated.kotCode,
      shopName: updated.shopName,
      stallNumber: updated.stallNumber,
      status: updated.status,
      message: `${updated.kotCode} (${updated.stallNumber} · ${updated.shopName}) is ${labelMap[status]}.`,
      createdAt: nowIso,
    };
    if (hasDb) {
      await NotificationModel.create({ _id: notif.id, ...notif });
    } else {
      getMemoryStore().notifications.unshift(notif);
    }
    emitManomayEvent({ type: "order_updated", payload: notif });
  }

  return updated;
}

export async function markOrderGroupPaymentStatus(params: {
  orderGroupId?: string;
  receiptCode?: string;
  paymentStatus: PaymentStatus;
  paymentId: string;
}): Promise<OrderGroupDTO | null> {
  const hasDb = await ensureSeeded();
  if (hasDb) {
    const query = params.orderGroupId
      ? { _id: params.orderGroupId }
      : { receiptCode: params.receiptCode };
    const doc = (await OrderGroupModel.findOneAndUpdate(
      query,
      { paymentStatus: params.paymentStatus, paymentId: params.paymentId },
      { new: true }
    ).lean()) as Record<string, unknown> | null;
    if (!doc) return null;
    const group = docToOrderGroup(doc);
    await OrderModel.updateMany(
      { orderGroupId: group.id },
      { paymentStatus: params.paymentStatus, paymentId: params.paymentId }
    );
    return group;
  }

  const mem = getMemoryStore();
  const group = mem.orderGroups.find(
    (g) => g.id === params.orderGroupId || g.receiptCode === params.receiptCode
  );
  if (!group) return null;
  group.paymentStatus = params.paymentStatus;
  group.paymentId = params.paymentId;
  for (const ord of mem.orders) {
    if (ord.orderGroupId === group.id) {
      ord.paymentStatus = params.paymentStatus;
      ord.paymentId = params.paymentId;
    }
  }
  return { ...group };
}

export async function listRecentNotifications(
  tableNumber?: string,
  parkId = DEFAULT_PARK_ID
): Promise<NotificationDTO[]> {
  const normalized = tableNumber ? normalizeTableCode(tableNumber) : undefined;
  const hasDb = await ensureSeeded();
  if (hasDb) {
    const q: Record<string, unknown> = { parkId };
    if (normalized) q.tableNumber = normalized;
    const docs = (await NotificationModel.find(q)
      .sort({ createdAt: -1 })
      .limit(15)
      .lean()) as Record<string, unknown>[];
    return docs.map((d) => ({
      id: String(d._id),
      parkId: String(d.parkId),
      tableNumber: String(d.tableNumber),
      orderId: String(d.orderId),
      kotCode: String(d.kotCode),
      shopName: String(d.shopName),
      stallNumber: String(d.stallNumber),
      status: d.status as OrderStatus,
      message: String(d.message),
      createdAt: d.createdAt ? new Date(String(d.createdAt)).toISOString() : new Date().toISOString(),
    }));
  }
  return getMemoryStore()
    .notifications.filter((n) => {
      if (n.parkId !== parkId) return false;
      if (normalized && n.tableNumber !== normalized) return false;
      return true;
    })
    .slice(0, 15);
}
