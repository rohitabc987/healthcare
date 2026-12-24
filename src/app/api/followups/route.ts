import { NextResponse } from "next/server";
import { z } from "zod";
import {
  assertRole,
  canViewClinicalRecords,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
import { getClinicFollowupsForRole } from "@/lib/cache/server-loaders";
import { flushPilotDb, getStore, hydratePilotDb } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";
import { scheduleFollowupWithReminder } from "@/lib/services/operations";

const createSchema = z.object({
  patientId: z.string().min(1),
  doctorId: z.string().min(1),
  appointmentId: z.string().optional(),
  followupDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reasonSummary: z.string().min(3).max(200),
  clinicalNote: z.string().max(1000).optional(),
});

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);
    const url = new URL(request.url);
    const statusFilter = url.searchParams.get("status") || "";

    const includeClinical = canViewClinicalRecords(session.role);
    const cached = await getClinicFollowupsForRole(clinicId, session.role);
    const followups = statusFilter
      ? cached.filter((f) => f.status === statusFilter)
      : cached;

    return NextResponse.json({
      followups,
      clinicalNotesVisible: includeClinical,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "super_admin"]);
    const clinicId = requireClinicContext(session);

    const parsed = createSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid follow-up details.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    await hydratePilotDb([
      "clinics",
      "doctors",
      "patients",
      "clinic_patients",
      "followups",
      "followup_reminders",
    ]);
    const db = getStore();
    const link = db.clinic_patients.find(
      (cp) => cp.clinic_id === clinicId && cp.patient_id === parsed.data.patientId
    );
    if (!link) {
      return NextResponse.json({ error: "Patient not found in clinic." }, { status: 404 });
    }

    const followup = scheduleFollowupWithReminder({
      clinicId,
      patientId: parsed.data.patientId,
      doctorId: parsed.data.doctorId,
      appointmentId: parsed.data.appointmentId,
      followupDate: parsed.data.followupDate,
      reasonSummary: parsed.data.reasonSummary.trim(),
      clinicalNote: parsed.data.clinicalNote?.trim() || null,
      createdBy: session.userId,
    });

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId,
      action: "followup.created",
      entityType: "followup",
      entityId: followup.id,
    });
    await flushPilotDb(["followups", "followup_reminders", "audit_logs"]);

    return NextResponse.json({ followup }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
