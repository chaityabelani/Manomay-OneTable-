import { Pool } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var _pgPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var _pgSchemaReady: boolean | undefined;
}

export function resolvePostgresUrl(): string | null {
  const candidates = [
    process.env.DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.SUPABASE_DB_URL,
  ];
  for (const raw of candidates) {
    const val = raw?.trim();
    if (
      val &&
      (val.startsWith("postgres://") || val.startsWith("postgresql://"))
    ) {
      return val;
    }
  }
  return null;
}

export function isSupabaseDbConfigured(): boolean {
  return Boolean(resolvePostgresUrl());
}

export function getPool(): Pool | null {
  const url = resolvePostgresUrl();
  if (!url) return null;

  if (!global._pgPool) {
    const isLocal = url.includes("localhost") || url.includes("127.0.0.1");
    global._pgPool = new Pool({
      connectionString: url,
      max: 5,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 8_000,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });
    global._pgPool.on("error", (err) => {
      console.error("[Manomay Supabase] Idle pool error:", err.message);
    });
  }

  return global._pgPool;
}

export const SCHEMA_DDL = `
CREATE TABLE IF NOT EXISTS food_parks (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT NOT NULL,
  gst_number TEXT NOT NULL,
  platform_fee_pct DOUBLE PRECISION NOT NULL DEFAULT 2.5,
  active_tables INTEGER NOT NULL DEFAULT 24,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shops (
  id TEXT PRIMARY KEY,
  park_id TEXT NOT NULL REFERENCES food_parks(id) ON DELETE CASCADE,
  slug TEXT,
  stall_number TEXT NOT NULL,
  name TEXT NOT NULL,
  cuisine TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  logo_url TEXT NOT NULL DEFAULT '',
  banner_url TEXT NOT NULL DEFAULT '',
  is_veg_only BOOLEAN NOT NULL DEFAULT FALSE,
  is_open BOOLEAN NOT NULL DEFAULT TRUE,
  rush_minutes_offset INTEGER NOT NULL DEFAULT 0,
  rating DOUBLE PRECISION NOT NULL DEFAULT 4.6,
  commission_pct DOUBLE PRECISION NOT NULL DEFAULT 8,
  verification_status TEXT NOT NULL DEFAULT 'verified',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE shops ADD COLUMN IF NOT EXISTS slug TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '';
ALTER TABLE shops ADD COLUMN IF NOT EXISTS logo_url TEXT NOT NULL DEFAULT '';
ALTER TABLE shops ADD COLUMN IF NOT EXISTS banner_url TEXT NOT NULL DEFAULT '';
ALTER TABLE shops ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'verified';
CREATE INDEX IF NOT EXISTS idx_shops_park ON shops(park_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_shops_slug ON shops(LOWER(slug));

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  park_id TEXT NOT NULL REFERENCES food_parks(id) ON DELETE CASCADE,
  shop_id TEXT NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  price INTEGER NOT NULL,
  stock_count INTEGER NOT NULL DEFAULT 50,
  is_veg BOOLEAN NOT NULL,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  estimated_prep_minutes INTEGER NOT NULL DEFAULT 10,
  spice_level TEXT NOT NULL DEFAULT 'medium',
  is_jain_available BOOLEAN NOT NULL DEFAULT FALSE,
  modifiers JSONB NOT NULL DEFAULT '[]'::jsonb,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  verified_by_vendor BOOLEAN NOT NULL DEFAULT TRUE,
  image_url TEXT NOT NULL DEFAULT '',
  is_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE products ADD COLUMN IF NOT EXISTS stock_count INTEGER NOT NULL DEFAULT 50;
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_flagged BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS idx_products_park_shop ON products(park_id, shop_id);

CREATE TABLE IF NOT EXISTS order_groups (
  id TEXT PRIMARY KEY,
  receipt_code TEXT UNIQUE NOT NULL,
  park_id TEXT NOT NULL REFERENCES food_parks(id) ON DELETE CASCADE,
  table_number TEXT NOT NULL,
  session_id TEXT,
  user_id TEXT,
  diner_names JSONB NOT NULL DEFAULT '[]'::jsonb,
  pickup_mode TEXT NOT NULL DEFAULT 'together',
  settlement_mode TEXT NOT NULL DEFAULT 'single_host',
  subtotal INTEGER NOT NULL,
  gst_amount INTEGER NOT NULL,
  platform_fee INTEGER NOT NULL,
  discount_amount INTEGER NOT NULL DEFAULT 0,
  coupon_code TEXT,
  grand_total INTEGER NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'pending',
  payment_id TEXT,
  order_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE order_groups ADD COLUMN IF NOT EXISTS user_id TEXT;
ALTER TABLE order_groups ADD COLUMN IF NOT EXISTS discount_amount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE order_groups ADD COLUMN IF NOT EXISTS coupon_code TEXT;
CREATE INDEX IF NOT EXISTS idx_order_groups_park_table ON order_groups(park_id, table_number);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  kot_code TEXT NOT NULL,
  order_group_id TEXT NOT NULL REFERENCES order_groups(id) ON DELETE CASCADE,
  receipt_code TEXT NOT NULL,
  park_id TEXT NOT NULL REFERENCES food_parks(id) ON DELETE CASCADE,
  shop_id TEXT NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  shop_name TEXT NOT NULL,
  stall_number TEXT NOT NULL,
  table_number TEXT NOT NULL,
  session_id TEXT,
  user_id TEXT,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal INTEGER NOT NULL,
  gst_amount INTEGER NOT NULL,
  platform_fee INTEGER NOT NULL,
  total_amount INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'placed',
  payment_status TEXT NOT NULL DEFAULT 'pending',
  payment_id TEXT,
  pickup_mode TEXT NOT NULL DEFAULT 'together',
  estimated_ready_minutes INTEGER NOT NULL DEFAULT 10,
  fire_delay_minutes INTEGER NOT NULL DEFAULT 0,
  fire_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS user_id TEXT;
CREATE INDEX IF NOT EXISTS idx_orders_park_shop_status ON orders(park_id, shop_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_table ON orders(table_number);

CREATE TABLE IF NOT EXISTS table_sessions (
  id TEXT PRIMARY KEY,
  park_id TEXT NOT NULL REFERENCES food_parks(id) ON DELETE CASCADE,
  table_number TEXT NOT NULL,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  token TEXT,
  shared_tab JSONB NOT NULL DEFAULT '[]'::jsonb,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_table_sessions_park ON table_sessions(park_id, table_number);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT,
  phone TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'customer',
  saved_address TEXT NOT NULL DEFAULT '',
  dietary_preference TEXT NOT NULL DEFAULT 'all',
  loyalty_points INTEGER NOT NULL DEFAULT 250,
  is_banned BOOLEAN NOT NULL DEFAULT FALSE,
  shop_id TEXT,
  park_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS saved_address TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS dietary_preference TEXT NOT NULL DEFAULT 'all';
ALTER TABLE users ADD COLUMN IF NOT EXISTS loyalty_points INTEGER NOT NULL DEFAULT 250;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_banned BOOLEAN NOT NULL DEFAULT FALSE;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email));

CREATE TABLE IF NOT EXISTS wishlists (
  user_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  park_id TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  user_id TEXT NOT NULL,
  user_name TEXT NOT NULL,
  order_id TEXT,
  rating INTEGER NOT NULL,
  comment TEXT NOT NULL DEFAULT '',
  is_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS coupons (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  type TEXT NOT NULL DEFAULT 'percentage',
  value INTEGER NOT NULL,
  min_order INTEGER NOT NULL DEFAULT 0,
  usage_limit INTEGER NOT NULL DEFAULT 100,
  used_count INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS payout_requests (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  amount INTEGER NOT NULL,
  destination TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_role TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  park_id TEXT NOT NULL,
  table_number TEXT NOT NULL,
  order_id TEXT NOT NULL,
  kot_code TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  stall_number TEXT NOT NULL,
  status TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_park_table ON notifications(park_id, table_number, created_at DESC);

CREATE TABLE IF NOT EXISTS vendor_inquiries (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  sender_name TEXT NOT NULL,
  sender_email TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_vendor_inquiries_shop ON vendor_inquiries(shop_id, created_at DESC);
`;
