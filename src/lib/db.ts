import mongoose from "mongoose";

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var _mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = global._mongooseCache ?? {
  conn: null,
  promise: null,
};
global._mongooseCache = cached;

function resolveMongoUri(): string | null {
  const mongoUri = process.env.MONGODB_URI?.trim();
  if (mongoUri) return mongoUri;

  const dbUrl = process.env.DATABASE_URL?.trim();
  if (dbUrl && (dbUrl.startsWith("mongodb://") || dbUrl.startsWith("mongodb+srv://"))) {
    return dbUrl;
  }
  return null;
}

export function isMongoConfigured(): boolean {
  return Boolean(resolveMongoUri());
}

export async function connectDB(): Promise<typeof mongoose | null> {
  const uri = resolveMongoUri();
  if (!uri) {
    return null;
  }

  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(uri, {
        bufferCommands: false,
        maxPoolSize: 10,
      })
      .then((m) => m);
  }

  try {
    cached.conn = await cached.promise;
    return cached.conn;
  } catch (err) {
    cached.promise = null;
    console.error("[Manomay DB] Connection failed, falling back safely:", err);
    return null;
  }
}
