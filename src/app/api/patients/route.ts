import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId } from "@/lib/auth/crypto";
import {
  assertRole,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
import { APP_BRAND } from "@/lib/constants";
import { commitStore, getStore } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";
import { normalizePhone } from "@/lib/utils";

const createPatientSchema = z.object({
  fullName: z.string().min(2).max(120),
  phone: z.string().min(10).max(20),
  age: z.number().int().min(0).max(130).optional().nullable(),
  gender: z.enum(["male", "female", "other", "prefer_not_to_say"]).optional().nullable(),
  email: z.string().email().optional().or(z.literal("")),
  city: z.string().max(60).optional(),
  administrativeNotes: z.string().max(500).optional(),
  whatsappConsentGranted: z.boolean().default(true),
});

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();

    const db = getStore();
    const patients = db.clinic_patients
      .filter((cp) => cp.clinic_id === clinicId && cp.is_active)
      .map((cp) => {
        const patient = db.patients.find((p) => p.id === cp.patient_id);
        if (!patient) return null;
        const consent = db.patient_consents.find(
          (pc) =>
            pc.clinic_id === clinicId &&
            pc.patient_id === patient.id &&
            pc.channel === "whatsapp"
        );
        const apptCount = db.appointments.filter(
          (a) => a.clinic_id === clinicId && a.patient_id === patient.id
        ).length;
        const pendingFollowups = db.followups.filter(
          (f) =>
            f.clinic_id === clinicId &&
            f.patient_id === patient.id &&
            ["upcoming", "reminder_sent", "patient_responded", "overdue"].includes(f.status)
        ).length;

        return {
          ...patient,
          clinic_patient_id: cp.id,
          clinic_patient_code: cp.clinic_patient_code,
          registered_via: cp.registered_via,
          onboarding_state: cp.onboarding_state,
          last_visit_at: cp.last_visit_at,
          administrative_notes: cp.administrative_notes,
          whatsapp_consent: consent?.status ?? "pending",
          appointment_count: apptCount,
          pending_followups: pendingFollowups,
        };
      })
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .filter((p) => {
        if (!q) return true;
        return `${p.full_name} ${p.phone} ${p.clinic_patient_code}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));

    return NextResponse.json({ patients });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);

    const parsed = createPatientSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid patient details.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = getStore();
    const clinic = db.clinics.find((c) => c.id === clinicId);
    if (!clinic) {
      return NextResponse.json({ error: "Clinic not found." }, { status: 404 });
    }

    const phone = normalizePhone(parsed.data.phone);
    // Check duplicate ONLY inside this clinic (never auto-merge across clinics)
    const duplicate = db.clinic_patients.find((cp) => {
      if (cp.clinic_id !== clinicId) return false;
      const pat = db.patients.find((p) => p.id === cp.patient_id);
      return pat && normalizePhone(pat.phone) === phone;
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "A patient with this phone number is already registered at this clinic." },
        { status: 409 }
      );
    }

    const nowIso = new Date().toISOString();
    const patientId = generateId();
    const patient = {
      id: patientId,
      user_id: null,
      full_name: parsed.data.fullName.trim(),
      phone,
      age: parsed.data.age ?? null,
      date_of_birth: null,
      gender: parsed.data.gender ?? null,
      email: parsed.data.email?.trim() || null,
      city: parsed.data.city?.trim() || clinic.city,
      is_demo: clinic.is_demo,
      created_at: nowIso,
      updated_at: nowIso,
    };
    db.patients.unshift(patient);

    const count = db.clinic_patients.filter((cp) => cp.clinic_id === clinicId).length + 1;
    const prefix = clinic.clinic_code.slice(0, 3).toUpperCase();
    const clinicPatient = {
      id: generateId(),
      clinic_id: clinicId,
      patient_id: patientId,
      clinic_patient_code: `${prefix}-${String(count).padStart(4, "0")}`,
      registered_via: "manual" as const,
      onboarding_state: "confirmed" as const,
      last_visit_at: null,
      administrative_notes: parsed.data.administrativeNotes?.trim() || null,
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    };
    db.clinic_patients.unshift(clinicPatient);

    db.patient_consents.push({
      id: generateId(),
      clinic_id: clinicId,
      patient_id: patientId,
      channel: "whatsapp",
      status: parsed.data.whatsappConsentGranted ? "granted" : "pending",
      consent_version: APP_BRAND.consentVersion,
      source: "clinic_registration",
      granted_at: parsed.data.whatsappConsentGranted ? nowIso : null,
      withdrawn_at: null,
      updated_at: nowIso,
    });

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId,
      action: "patient.created",
      entityType: "patient",
      entityId: patientId,
    });

    commitStore();
    return NextResponse.json({ patient, clinicPatient }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
