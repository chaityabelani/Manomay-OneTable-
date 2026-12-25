import crypto from "crypto";

const DEFAULT_SECRET = "manomay-dev-table-qr-secret-change-me";

function getSecret(): string {
  return process.env.TABLE_QR_SECRET || DEFAULT_SECRET;
}

export function normalizeTableCode(raw?: string | null): string {
  if (!raw) return "TBL-08";
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
  if (!cleaned) return "TBL-08";
  if (/^\d+$/.test(cleaned)) {
    return `TBL-${cleaned.padStart(2, "0")}`;
  }
  if (/^TBL\d+$/.test(cleaned)) {
    return `TBL-${cleaned.slice(3).padStart(2, "0")}`;
  }
  return cleaned;
}

export function signTableToken(parkId: string, tableNumber: string): string {
  const normalizedTable = normalizeTableCode(tableNumber);
  const exp = Date.now() + 1000 * 60 * 60 * 6; // 6-hour TTL
  const payload = `${parkId}.${normalizedTable}.${exp}`;
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyTableToken(token?: string | null): {
  valid: boolean;
  parkId?: string;
  tableNumber?: string;
  expired?: boolean;
} {
  if (!token) return { valid: false };
  const parts = token.split(".");
  if (parts.length !== 4) return { valid: false };

  const [parkId, tableNumber, expStr, sig] = parts;
  const payload = `${parkId}.${tableNumber}.${expStr}`;
  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");

  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { valid: false };
    }
  } catch {
    return { valid: false };
  }

  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) {
    return { valid: false, expired: true };
  }

  return { valid: true, parkId, tableNumber };
}

export interface SignedTableQrItem {
  table: string;
  sig: string;
  href: string;
}

export function buildSignedTableQrLinks(
  parkId: string,
  tables: string[]
): SignedTableQrItem[] {
  return tables.map((tbl) => {
    const normalized = normalizeTableCode(tbl);
    const token = signTableToken(parkId, normalized);
    return {
      table: normalized,
      sig: token.split(".")[3] || "",
      href: `/menu?park=${encodeURIComponent(parkId)}&table=${encodeURIComponent(
        normalized
      )}&token=${encodeURIComponent(token)}`,
    };
  });
}
