import { NextResponse } from "next/server";
import { z } from "zod";
import {
  assertClinicOwnership,
  assertRole,
  handleApiError,
  requireSession,
} from "@/lib/auth/guards";
import { commitStore, flushPilotDb, getStore, hydratePilotDb } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";

const patchSchema = z.object({
  status: z.enum([
    "upcoming",
    "reminder_sent",
    "patient_responded",
    "appointment_booked",
    "completed",
    "overdue",
    "cancelled",
  ]),
  patientResponse: z.string().max(300).optional(),
  followupDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const { id } = await params;

    await hydratePilotDb(["followups"]);
    const db = getStore();
    const fu = db.followups.find((f) => f.id === id);
    if (!fu) {
      return NextResponse.json({ error: "Follow-up not found." }, { status: 404 });
    }
    assertClinicOwnership(session, fu.clinic_id);

    const parsed = patchSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status payload." }, { status: 400 });
    }

    fu.status = parsed.data.status;
    if (parsed.data.patientResponse !== undefined) {
      fu.patient_response = parsed.data.patientResponse;
    }
    if (parsed.data.followupDate) fu.followup_date = parsed.data.followupDate;
    fu.updated_at = new Date().toISOString();
    commitStore();

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId: fu.clinic_id,
      action: "followup.status_updated",
      entityType: "followup",
      entityId: fu.id,
      metadata: { status: fu.status },
    });

    await flushPilotDb(["followups", "audit_logs"]);
    return NextResponse.json({ followup: fu });
  } catch (err) {
    return handleApiError(err);
  }
}
