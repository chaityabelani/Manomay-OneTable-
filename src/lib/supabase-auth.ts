import { DEFAULT_PARK_ID } from "@/lib/seed";
import type { UserProfileDTO, UserRole } from "@/types/manomay";

export interface SupabaseConfig {
  url: string;
  serviceKey: string;
  projectRef: string | null;
}

export interface SupabaseAuthenticatedUser {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  isOwner?: boolean;
  assignedParkId?: string;
  parkName?: string;
  mfaCode?: string;
  shopId?: string;
  shopName?: string;
  shopSlug?: string;
  stallNumber?: string;
  cuisine?: string;
  parkId: string;
}

function decodeJwtRef(jwt: string): string | null {
  try {
    const parts = jwt.split(".");
    if (parts.length < 2) return null;
    const payloadJson = Buffer.from(parts[1], "base64url").toString("utf8");
    const parsed = JSON.parse(payloadJson) as { ref?: string };
    return typeof parsed.ref === "string" ? parsed.ref : null;
  } catch {
    return null;
  }
}

export function resolveSupabaseAuthConfig(): SupabaseConfig | null {
  const serviceKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_KEY ||
    ""
  ).trim();

  if (!serviceKey) return null;

  const projectRef = decodeJwtRef(serviceKey);
  const envUrl = (
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    ""
  ).trim();
  const rawUrl =
    projectRef && (!envUrl || !envUrl.includes(projectRef))
      ? `https://${projectRef}.supabase.co`
      : envUrl || (projectRef ? `https://${projectRef}.supabase.co` : "");

  if (!rawUrl) return null;

  return {
    url: rawUrl.replace(/\/+$/, ""),
    serviceKey,
    projectRef,
  };
}

export async function checkSupabaseAuthHealth(): Promise<{
  configured: boolean;
  connected: boolean;
  projectRef: string | null;
  error: string | null;
}> {
  const cfg = resolveSupabaseAuthConfig();
  if (!cfg) {
    return {
      configured: false,
      connected: false,
      projectRef: null,
      error: "Supabase URL or service role key not configured",
    };
  }

  try {
    const res = await fetch(`${cfg.url}/auth/v1/settings`, {
      headers: {
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) {
      return {
        configured: true,
        connected: false,
        projectRef: cfg.projectRef,
        error: `Supabase Auth returned HTTP ${res.status}`,
      };
    }
    return {
      configured: true,
      connected: true,
      projectRef: cfg.projectRef,
      error: null,
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      projectRef: cfg.projectRef,
      error: err instanceof Error ? err.message : "Supabase Auth unreachable",
    };
  }
}

export async function supabaseCreateUser(input: {
  email: string;
  password: string;
  name: string;
  role: UserRole;
  phone?: string;
  isOwner?: boolean;
  assignedParkId?: string;
  parkName?: string;
  mfaCode?: string;
  shopId?: string;
  shopName?: string;
  shopSlug?: string;
  stallNumber?: string;
  cuisine?: string;
  parkId?: string;
}): Promise<
  | { skipped: true }
  | { skipped: false; ok: true; user: SupabaseAuthenticatedUser }
  | { skipped: false; ok: false; status: number; error: string }
> {
  const cfg = resolveSupabaseAuthConfig();
  if (!cfg) return { skipped: true };

  const normalizedEmail = input.email.trim().toLowerCase();
  const res = await fetch(`${cfg.url}/auth/v1/admin/users`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: cfg.serviceKey,
      Authorization: `Bearer ${cfg.serviceKey}`,
    },
    body: JSON.stringify({
      email: normalizedEmail,
      password: input.password,
      email_confirm: true,
      user_metadata: {
        name: input.name.trim(),
        role: input.role,
        phone: input.phone?.trim() || "",
        isOwner: input.role === "super-admin" ? Boolean(input.isOwner) : undefined,
        assignedParkId: input.assignedParkId,
        parkName: input.parkName,
        mfaCode: input.mfaCode,
        shopId: input.shopId,
        shopName: input.shopName,
        shopSlug: input.shopSlug,
        stallNumber: input.stallNumber,
        cuisine: input.cuisine,
        parkId: input.assignedParkId || input.parkId || DEFAULT_PARK_ID,
      },
    }),
    cache: "no-store",
  });

  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    msg?: string;
    message?: string;
    error_description?: string;
  };

  if (!res.ok) {
    const errText =
      data.msg || data.message || data.error_description || "Registration failed";
    if (
      res.status === 422 &&
      (errText.toLowerCase().includes("already") ||
        errText.toLowerCase().includes("registered"))
    ) {
      return {
        skipped: false,
        ok: false,
        status: 409,
        error: "An account with this email already exists.",
      };
    }
    if (
      errText.toLowerCase().includes("already") ||
      errText.toLowerCase().includes("registered")
    ) {
      return {
        skipped: false,
        ok: false,
        status: 409,
        error: "An account with this email already exists.",
      };
    }
    return {
      skipped: false,
      ok: false,
      status: res.status >= 400 ? res.status : 500,
      error: errText,
    };
  }

  invalidateSupabaseUsersCache();

  return {
    skipped: false,
    ok: true,
    user: {
      userId: data.id || `sb-${Date.now().toString(36)}`,
      name: input.name.trim(),
      email: normalizedEmail,
      role: input.role,
      isOwner: input.role === "super-admin" ? Boolean(input.isOwner) : undefined,
      assignedParkId: input.assignedParkId,
      parkName: input.parkName,
      mfaCode: input.mfaCode,
      shopId: input.shopId,
      shopName: input.shopName,
      shopSlug: input.shopSlug,
      stallNumber: input.stallNumber,
      cuisine: input.cuisine,
      parkId: input.assignedParkId || input.parkId || DEFAULT_PARK_ID,
    },
  };
}

async function findSupabaseUserByEmail(
  cfg: SupabaseConfig,
  email: string
): Promise<boolean> {
  const lower = email.toLowerCase();
  try {
    for (let page = 1; page <= 5; page++) {
      const res = await fetch(
        `${cfg.url}/auth/v1/admin/users?page=${page}&per_page=100`,
        {
          headers: {
            apikey: cfg.serviceKey,
            Authorization: `Bearer ${cfg.serviceKey}`,
          },
          cache: "no-store",
        }
      );
      if (!res.ok) return false;
      const data = (await res.json()) as {
        users?: Array<{ email?: string }>;
      };
      const users = data.users ?? [];
      if (users.some((u) => u.email?.toLowerCase() === lower)) {
        return true;
      }
      if (users.length < 100) break;
    }
    return false;
  } catch {
    return false;
  }
}

export async function supabasePasswordLogin(input: {
  email: string;
  password: string;
  expectedRole?: UserRole;
}): Promise<
  | { found: false }
  | { found: true; ok: true; user: SupabaseAuthenticatedUser }
  | { found: true; ok: false; status: number; error: string }
> {
  const cfg = resolveSupabaseAuthConfig();
  if (!cfg) return { found: false };

  const normalizedEmail = input.email.trim().toLowerCase();

  try {
    const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
      },
      body: JSON.stringify({
        email: normalizedEmail,
        password: input.password,
      }),
      cache: "no-store",
    });

    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as {
        error_code?: string;
        msg?: string;
        error_description?: string;
      };
      const msgText = (
        errBody.error_code ||
        errBody.msg ||
        errBody.error_description ||
        ""
      ).toLowerCase();
      if (msgText.includes("banned") || msgText.includes("suspended")) {
        return {
          found: true,
          ok: false,
          status: 403,
          error: "This account has been suspended or disabled.",
        };
      }

      const existsInSupabase = await findSupabaseUserByEmail(
        cfg,
        normalizedEmail
      );
      if (existsInSupabase) {
        return {
          found: true,
          ok: false,
          status: 401,
          error: "Invalid email or password.",
        };
      }
      return { found: false };
    }

    const data = (await res.json()) as {
      user?: {
        id?: string;
        email?: string;
        banned_until?: string | null;
        user_metadata?: Record<string, unknown>;
      };
    };

    const sbUser = data.user;
    if (!sbUser?.id) return { found: false };

    const meta = sbUser.user_metadata || {};
    const bannedUntilMs = sbUser.banned_until
      ? new Date(sbUser.banned_until).getTime()
      : 0;
    if (Boolean(meta.isBanned) || bannedUntilMs > Date.now()) {
      return {
        found: true,
        ok: false,
        status: 403,
        error: "This account has been suspended or disabled.",
      };
    }

    const userRole = (
      typeof meta.role === "string" ? meta.role : "customer"
    ) as UserRole;

    if (input.expectedRole && userRole !== input.expectedRole) {
      return {
        found: true,
        ok: false,
        status: 403,
        error: `Account belongs to the ${userRole} portal, not ${input.expectedRole}.`,
      };
    }

    return {
      found: true,
      ok: true,
      user: {
        userId: sbUser.id,
        name:
          typeof meta.name === "string" && meta.name.trim()
            ? meta.name.trim()
            : normalizedEmail.split("@")[0],
        email: sbUser.email || normalizedEmail,
        role: userRole,
        isOwner:
          typeof meta.isOwner === "boolean" ? meta.isOwner : undefined,
        assignedParkId:
          typeof meta.assignedParkId === "string"
            ? meta.assignedParkId
            : undefined,
        parkName:
          typeof meta.parkName === "string" ? meta.parkName : undefined,
        mfaCode: typeof meta.mfaCode === "string" ? meta.mfaCode : undefined,
        shopId: typeof meta.shopId === "string" ? meta.shopId : undefined,
        shopName: typeof meta.shopName === "string" ? meta.shopName : undefined,
        shopSlug: typeof meta.shopSlug === "string" ? meta.shopSlug : undefined,
        stallNumber:
          typeof meta.stallNumber === "string" ? meta.stallNumber : undefined,
        cuisine: typeof meta.cuisine === "string" ? meta.cuisine : undefined,
        parkId:
          typeof meta.parkId === "string"
            ? meta.parkId
            : typeof meta.assignedParkId === "string"
              ? meta.assignedParkId
              : DEFAULT_PARK_ID,
      },
    };
  } catch {
    return { found: false };
  }
}

declare global {
  // eslint-disable-next-line no-var
  var _manomaySbUsersCache:
    | { users: UserProfileDTO[]; expiresAt: number }
    | undefined;
  // eslint-disable-next-line no-var
  var _manomaySbUsersInflight: Promise<UserProfileDTO[]> | undefined;
}

export function invalidateSupabaseUsersCache(): void {
  global._manomaySbUsersCache = undefined;
}

export async function supabaseListUsers(forceFresh = false): Promise<UserProfileDTO[]> {
  const cfg = resolveSupabaseAuthConfig();
  if (!cfg) return [];

  if (
    !forceFresh &&
    global._manomaySbUsersCache &&
    Date.now() < global._manomaySbUsersCache.expiresAt
  ) {
    return global._manomaySbUsersCache.users;
  }
  if (!forceFresh && global._manomaySbUsersInflight) {
    return global._manomaySbUsersInflight;
  }

  const req = (async (): Promise<UserProfileDTO[]> => {
    try {
      const res = await fetch(
        `${cfg.url}/auth/v1/admin/users?page=1&per_page=100`,
        {
          headers: {
            apikey: cfg.serviceKey,
            Authorization: `Bearer ${cfg.serviceKey}`,
          },
          cache: "no-store",
          signal: AbortSignal.timeout(4000),
        }
      );
      if (!res.ok) return [];
      const data = (await res.json()) as {
        users?: Array<{
          id?: string;
          email?: string;
          created_at?: string;
          banned_until?: string | null;
          user_metadata?: Record<string, unknown>;
        }>;
      };
      const users = (data.users ?? [])
        .filter((u) => Boolean(u.id && u.email))
        .map((u) => {
          const meta = u.user_metadata || {};
          const role =
            meta.role === "vendor" || meta.role === "super-admin"
              ? (meta.role as UserRole)
              : "customer";
          const bannedUntilMs = u.banned_until
            ? new Date(u.banned_until).getTime()
            : 0;
          const isBanned =
            Boolean(meta.isBanned) || bannedUntilMs > Date.now();
          return {
            id: String(u.id),
            name:
              typeof meta.name === "string" && meta.name.trim()
                ? meta.name.trim()
                : String(u.email).split("@")[0],
            email: String(u.email),
            phone: typeof meta.phone === "string" ? meta.phone : "",
            role,
            savedAddress: "",
            dietaryPreference: "all" as const,
            loyaltyPoints: role === "customer" ? 250 : 0,
            isBanned,
            shopId: typeof meta.shopId === "string" ? meta.shopId : undefined,
            createdAt: u.created_at || new Date().toISOString(),
          };
        });
      global._manomaySbUsersCache = {
        users,
        expiresAt: Date.now() + 20_000,
      };
      return users;
    } catch {
      return [];
    } finally {
      global._manomaySbUsersInflight = undefined;
    }
  })();

  global._manomaySbUsersInflight = req;
  return req;
}

export async function supabaseSetUserBanned(
  userId: string,
  isBanned: boolean
): Promise<boolean> {
  const cfg = resolveSupabaseAuthConfig();
  if (!cfg) return false;

  try {
    let existingMeta: Record<string, unknown> = {};
    const curRes = await fetch(
      `${cfg.url}/auth/v1/admin/users/${encodeURIComponent(userId)}`,
      {
        headers: {
          apikey: cfg.serviceKey,
          Authorization: `Bearer ${cfg.serviceKey}`,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      }
    );
    if (curRes.ok) {
      const curData = (await curRes.json()) as {
        user_metadata?: Record<string, unknown>;
      };
      existingMeta = curData.user_metadata ?? {};
    }

    const res = await fetch(
      `${cfg.url}/auth/v1/admin/users/${encodeURIComponent(userId)}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          apikey: cfg.serviceKey,
          Authorization: `Bearer ${cfg.serviceKey}`,
        },
        body: JSON.stringify({
          ban_duration: isBanned ? "876000h" : "none",
          user_metadata: { ...existingMeta, isBanned },
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      }
    );
    if (res.ok) invalidateSupabaseUsersCache();
    return res.ok;
  } catch {
    return false;
  }
}
