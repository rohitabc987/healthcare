import { NextResponse } from "next/server";
import { z } from "zod";
import {
  assertRole,
  canViewClinicalRecords,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
import { commitStore, flushPilotDb, getStore, hydratePilotDb } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";
import {
  buildClinicSearchTokens,
  buildPatientSearchTokens,
  sanitizePatientForClinic,
} from "@/lib/services/patient-identity";
import { normalizePhone } from "@/lib/utils";

const patchSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  phone: z.string().min(10).max(20).optional(),
  age: z.number().int().min(0).max(130).nullable().optional(),
  gender: z.enum(["male", "female", "other", "prefer_not_to_say"]).nullable().optional(),
  email: z.string().email().nullable().optional().or(z.literal("")),
  city: z.string().max(60).nullable().optional(),
  administrativeNotes: z.string().max(500).nullable().optional(),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);
    const { id } = await params;

    await hydratePilotDb([
      "clinics",
      "patients",
      "clinic_patients",
      "patient_consents",
      "appointments",
      "followups",
      "doctors",
      "prescriptions",
      "messages",
    ]);
    const db = getStore();
    const clinic = db.clinics.find((c) => c.id === clinicId) ?? null;
    const link = db.clinic_patients.find(
      (cp) => cp.clinic_id === clinicId && cp.patient_id === id
    );
    if (!link) {
      return NextResponse.json(
        { error: "Patient not found in your clinic." },
        { status: 404 }
      );
    }

    const patient = db.patients.find((p) => p.id === id);
    if (!patient) {
      return NextResponse.json({ error: "Patient not found." }, { status: 404 });
    }

    const includeClinical = canViewClinicalRecords(session.role);
    const consents = db.patient_consents.filter(
      (pc) => pc.clinic_id === clinicId && pc.patient_id === id
    );
    const appointments = db.appointments
      .filter((a) => a.clinic_id === clinicId && a.patient_id === id)
      .sort((a, b) => b.appointment_date.localeCompare(a.appointment_date))
      .map((a) => ({
        ...a,
        doctor_name: db.doctors.find((d) => d.id === a.doctor_id)?.full_name ?? "Doctor",
      }));
    const followups = db.followups
      .filter((f) => f.clinic_id === clinicId && f.patient_id === id)
      .sort((a, b) => b.followup_date.localeCompare(a.followup_date))
      .map((f) => ({
        ...f,
        clinical_note: includeClinical ? f.clinical_note : null,
        doctor_name: db.doctors.find((d) => d.id === f.doctor_id)?.full_name ?? "Doctor",
      }));
    const prescriptions = includeClinical
      ? db.prescriptions.filter((rx) => rx.clinic_id === clinicId && rx.patient_id === id)
      : [];
    const messages = db.messages
      .filter((m) => m.clinic_id === clinicId && m.patient_id === id)
      .sort((a, b) => b.sent_at.localeCompare(a.sent_at))
      .slice(0, 20);

    return NextResponse.json({
      clinic: clinic ? { name: clinic.name, city: clinic.city } : null,
      patient: sanitizePatientForClinic(patient as unknown as Record<string, unknown>),
      clinicPatient: link,
      consents,
      appointments,
      followups,
      prescriptions,
      messages,
      clinicalRecordsVisible: includeClinical,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);
    const { id } = await params;

    await hydratePilotDb([
      "clinics",
      "patients",
      "clinic_patients",
      "patient_consents",
      "appointments",
      "followups",
      "doctors",
      "prescriptions",
      "messages",
    ]);
    const db = getStore();
    const clinic = db.clinics.find((c) => c.id === clinicId) ?? null;
    const link = db.clinic_patients.find(
      (cp) => cp.clinic_id === clinicId && cp.patient_id === id
    );
    if (!link) {
      return NextResponse.json(
        { error: "Patient not found in your clinic." },
        { status: 404 }
      );
    }

    const patient = db.patients.find((p) => p.id === id);
    if (!patient) {
      return NextResponse.json({ error: "Patient not found." }, { status: 404 });
    }

    const parsed = patchSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
    }

    if (parsed.data.fullName) patient.full_name = parsed.data.fullName.trim();
    if (parsed.data.phone) patient.phone = normalizePhone(parsed.data.phone);
    if (parsed.data.age !== undefined) patient.age = parsed.data.age;
    if (parsed.data.gender !== undefined) patient.gender = parsed.data.gender;
    if (parsed.data.email !== undefined) patient.email = parsed.data.email || null;
    if (parsed.data.city !== undefined) patient.city = parsed.data.city;
    if (parsed.data.fullName || parsed.data.phone) {
      const tokens = buildPatientSearchTokens({
        fullName: patient.full_name,
        phone: patient.phone,
        healthId: patient.health_id ?? null,
        clinicPatientCode: link.clinic_patient_code,
      });
      patient.search_tokens = tokens;
      const cIds = patient.clinic_ids?.length ? patient.clinic_ids : [clinicId];
      patient.clinic_search_tokens = cIds.flatMap((cid) =>
        buildClinicSearchTokens(cid, tokens)
      );
    }
    patient.updated_at = new Date().toISOString();

    if (parsed.data.administrativeNotes !== undefined) {
      link.administrative_notes = parsed.data.administrativeNotes;
      link.updated_at = patient.updated_at;
    }

    commitStore();
    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId,
      action: "patient.updated",
      entityType: "patient",
      entityId: id,
    });
    await flushPilotDb(["patients", "clinic_patients", "audit_logs"]);

    return NextResponse.json({
      clinic: clinic ? { name: clinic.name, city: clinic.city } : null,
      patient: sanitizePatientForClinic(patient as unknown as Record<string, unknown>),
      clinicPatient: link,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
