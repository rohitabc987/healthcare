import { NextResponse } from "next/server";
import { z } from "zod";
import {
  assertRole,
  canViewClinicalRecords,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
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

    await hydratePilotDb([
      "clinics",
      "doctors",
      "patients",
      "clinic_patients",
      "followups",
      "followup_reminders",
    ]);
    const db = getStore();
    const includeClinical = canViewClinicalRecords(session.role);

    const followups = db.followups
      .filter((f) => f.clinic_id === clinicId)
      .filter((f) => (!statusFilter ? true : f.status === statusFilter))
      .sort((a, b) => a.followup_date.localeCompare(b.followup_date))
      .map((f) => {
        const reminders = db.followup_reminders.filter((r) => r.followup_id === f.id);
        return {
          ...f,
          clinical_note: includeClinical ? f.clinical_note : null,
          patient_name: db.patients.find((p) => p.id === f.patient_id)?.full_name ?? "Patient",
          patient_phone: db.patients.find((p) => p.id === f.patient_id)?.phone ?? "",
          doctor_name: db.doctors.find((d) => d.id === f.doctor_id)?.full_name ?? "Doctor",
          reminder_status: reminders[0]?.status ?? "scheduled",
          reminder_scheduled_for: reminders[0]?.scheduled_for ?? null,
        };
      });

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
