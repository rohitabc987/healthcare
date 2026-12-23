import { NextResponse } from "next/server";
import { z } from "zod";
import { assertRole, handleApiError, requireSession } from "@/lib/auth/guards";
import { commitStore, flushPilotDb, getStore, hydratePilotDb } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";

const patchSchema = z.object({
  status: z.enum(["pending", "active", "suspended", "deactivated"]),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    assertRole(session, ["super_admin"]);
    const { id } = await params;

    const parsed = patchSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid clinic status." }, { status: 400 });
    }

    await hydratePilotDb(["clinics", "audit_logs"]);
    const db = getStore();
    const clinic = db.clinics.find((c) => c.id === id);
    if (!clinic) {
      return NextResponse.json({ error: "Clinic not found." }, { status: 404 });
    }

    const previousStatus = clinic.status;
    clinic.status = parsed.data.status;
    clinic.updated_at = new Date().toISOString();

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId: clinic.id,
      action: `clinic.status_${parsed.data.status}`,
      entityType: "clinic",
      entityId: clinic.id,
      metadata: { previousStatus, nextStatus: parsed.data.status },
    });

    commitStore();
    await flushPilotDb(["clinics", "audit_logs"]);
    return NextResponse.json({ clinic });
  } catch (err) {
    return handleApiError(err);
  }
}
