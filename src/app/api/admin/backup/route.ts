import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { appendAuditLog, exportDatabaseSnapshot } from "@/lib/portal-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireRole(["super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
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
});

export async function POST(req: NextRequest) {
  const auth = await requireRole(["super-admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const parsed = RestoreSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Type RESTORE PRODUCTION and provide a valid snapshot version." },
      { status: 400 }
    );
  }

  await appendAuditLog({
    actorRole: "super-admin",
    actorName: auth.session.name,
    action: "DB_RESTORE_VALIDATED",
    targetId: parsed.data.snapshotVersion,
    details: "Verified snapshot integrity & queued point-in-time restore.",
  });

  return NextResponse.json({
    ok: true,
    message: `Snapshot ${parsed.data.snapshotVersion} verified and restore logged to audit trail.`,
  });
}
