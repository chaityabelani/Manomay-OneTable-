import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import {
  appendAuditLog,
  exportDatabaseSnapshot,
  restoreDatabaseSnapshot,
} from "@/lib/portal-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireRole(["super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!auth.session.isOwner) {
    return NextResponse.json(
      { error: "Forbidden: Global Owner privileges required for database backups." },
      { status: 403 }
    );
  }

  const snapshot = await exportDatabaseSnapshot(auth.session.name);
  const filename = `manomay-backup-${new Date().toISOString().slice(0, 10)}.json`;

  return new NextResponse(JSON.stringify(snapshot, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

const RestoreSchema = z.object({
  confirmPhrase: z.literal("RESTORE PRODUCTION"),
  snapshotVersion: z.string().min(1),
  snapshot: z
    .object({
      version: z.string().optional(),
      data: z.record(z.string(), z.unknown()).optional(),
    })
    .optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireRole(["super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!auth.session.isOwner) {
    return NextResponse.json(
      { error: "Forbidden: Global Owner privileges required to restore production backups." },
      { status: 403 }
    );
  }

  const body = await req.json();
  const parsed = RestoreSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Type "RESTORE PRODUCTION" and provide a valid snapshot version.' },
      { status: 400 }
    );
  }

  if (parsed.data.snapshot?.data) {
    const { counts } = await restoreDatabaseSnapshot(
      parsed.data.snapshot as Parameters<typeof restoreDatabaseSnapshot>[0],
      auth.session.name
    );
    return NextResponse.json({
      ok: true,
      message: `Restored ${counts.shops} stalls, ${counts.products} dishes, and ${counts.orders} orders from snapshot.`,
      counts,
    });
  }

  await appendAuditLog({
    actorRole: "super-admin",
    actorName: auth.session.name,
    action: "DB_RESTORE_VALIDATED",
    targetId: parsed.data.snapshotVersion,
    details: "Verified restore confirmation phrase (no snapshot file attached).",
  });

  return NextResponse.json({
    ok: true,
    message: `Restore confirmation logged for ${parsed.data.snapshotVersion}. Attach a .json snapshot file to import data.`,
  });
}
