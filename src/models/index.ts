import mongoose, { Schema, type Model } from "mongoose";

const FoodParkSchema = new Schema(
  {
    _id: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    city: { type: String, required: true },
    address: { type: String, required: true },
    gstNumber: { type: String, required: true },
    platformFeePct: { type: Number, default: 2.5 },
    activeTables: { type: Number, default: 24 },
  },
  { timestamps: true }
);

const ShopSchema = new Schema(
  {
    _id: { type: String, required: true },
    parkId: { type: String, required: true, index: true },
    stallNumber: { type: String, required: true },
    name: { type: String, required: true },
    cuisine: { type: String, required: true },
    tagline: { type: String, default: "" },
    isVegOnly: { type: Boolean, default: false },
    isOpen: { type: Boolean, default: true },
    rushMinutesOffset: { type: Number, default: 0 },
    rating: { type: Number, default: 4.6 },
    commissionPct: { type: Number, default: 8 },
  },
  { timestamps: true }
);

const ProductSchema = new Schema(
  {
    _id: { type: String, required: true },
    parkId: { type: String, required: true, index: true },
    shopId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    description: { type: String, default: "" },
    category: { type: String, required: true },
    price: { type: Number, required: true },
    isVeg: { type: Boolean, required: true },
    isAvailable: { type: Boolean, default: true },
    estimatedPrepMinutes: { type: Number, default: 10 },
    spiceLevel: { type: String, enum: ["mild", "medium", "spicy"], default: "medium" },
    isJainAvailable: { type: Boolean, default: false },
    modifiers: [
      {
        name: String,
        options: [String],
      },
    ],
    tags: [String],
    verifiedByVendor: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const OrderLineSchema = new Schema(
  {
    productId: { type: String, required: true },
    shopId: { type: String, required: true },
    shopName: { type: String, required: true },
    stallNumber: { type: String, required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true },
    isVeg: { type: Boolean, required: true },
    estimatedPrepMinutes: { type: Number, default: 10 },
    dinerName: String,
    modifierSummary: String,
    notes: String,
  },
  { _id: false }
);

const OrderGroupSchema = new Schema(
  {
    _id: { type: String, required: true },
    receiptCode: { type: String, required: true, unique: true },
    parkId: { type: String, required: true, index: true },
    tableNumber: { type: String, required: true, index: true },
    sessionId: String,
    dinerNames: [String],
    pickupMode: { type: String, enum: ["together", "as_ready"], default: "together" },
    settlementMode: { type: String, enum: ["single_host", "split_diner"], default: "single_host" },
    subtotal: { type: Number, required: true },
    gstAmount: { type: Number, required: true },
    platformFee: { type: Number, required: true },
    grandTotal: { type: Number, required: true },
    paymentStatus: { type: String, enum: ["pending", "paid", "failed", "refunded"], default: "pending" },
    paymentId: String,
    orderIds: [String],
  },
  { timestamps: true }
);

const OrderSchema = new Schema(
  {
    _id: { type: String, required: true },
    kotCode: { type: String, required: true, index: true },
    orderGroupId: { type: String, required: true, index: true },
    receiptCode: { type: String, required: true },
    parkId: { type: String, required: true, index: true },
    shopId: { type: String, required: true, index: true },
    shopName: { type: String, required: true },
    stallNumber: { type: String, required: true },
    tableNumber: { type: String, required: true },
    sessionId: String,
    items: [OrderLineSchema],
    subtotal: { type: Number, required: true },
    gstAmount: { type: Number, required: true },
    platformFee: { type: Number, required: true },
    totalAmount: { type: Number, required: true },
    status: {
      type: String,
      enum: ["placed", "preparing", "ready", "delivered"],
      default: "placed",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending",
    },
    paymentId: String,
    pickupMode: { type: String, enum: ["together", "as_ready"], default: "together" },
    estimatedReadyMinutes: { type: Number, default: 10 },
    fireDelayMinutes: { type: Number, default: 0 },
    fireAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const TableSessionSchema = new Schema(
  {
    _id: { type: String, required: true },
    parkId: { type: String, required: true, index: true },
    tableNumber: { type: String, required: true },
    verified: { type: Boolean, default: false },
    token: String,
    sharedTab: [
      {
        id: String,
        productId: String,
        shopId: String,
        shopName: String,
        stallNumber: String,
        name: String,
        price: Number,
        quantity: Number,
        isVeg: Boolean,
        estimatedPrepMinutes: Number,
        dinerName: String,
        modifierSummary: String,
      },
    ],
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: true }
);

const UserSchema = new Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    role: { type: String, enum: ["customer", "vendor", "super-admin"], default: "customer" },
    shopId: String,
    parkId: String,
  },
  { timestamps: true }
);

const ReviewSchema = new Schema(
  {
    _id: { type: String, required: true },
    parkId: { type: String, required: true },
    shopId: { type: String, required: true },
    orderId: String,
    rating: { type: Number, min: 1, max: 5, required: true },
    comment: String,
  },
  { timestamps: true }
);

const NotificationSchema = new Schema(
  {
    _id: { type: String, required: true },
    parkId: { type: String, required: true, index: true },
    tableNumber: { type: String, required: true, index: true },
    orderId: { type: String, required: true },
    kotCode: { type: String, required: true },
    shopName: { type: String, required: true },
    stallNumber: { type: String, required: true },
    status: { type: String, enum: ["placed", "preparing", "ready", "delivered"], required: true },
    message: { type: String, required: true },
  },
  { timestamps: true }
);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getModel(name: string, schema: Schema): Model<any> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (mongoose.models[name] as Model<any>) || mongoose.model<any>(name, schema);
}

export const FoodParkModel = getModel("FoodPark", FoodParkSchema);
export const ShopModel = getModel("Shop", ShopSchema);
export const ProductModel = getModel("Product", ProductSchema);
export const OrderGroupModel = getModel("OrderGroup", OrderGroupSchema);
export const OrderModel = getModel("Order", OrderSchema);
export const TableSessionModel = getModel("TableSession", TableSessionSchema);
export const UserModel = getModel("User", UserSchema);
export const ReviewModel = getModel("Review", ReviewSchema);
export const NotificationModel = getModel("Notification", NotificationSchema);
