import { NextResponse } from "next/server";
import { z } from "zod";
import { assertRole, handleApiError, requireSession } from "@/lib/auth/guards";
import { commitStore, getStore } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";

export async function GET() {
  try {
    const session = await requireSession();
    assertRole(session, ["patient", "super_admin"]);
    const db = getStore();

    const patientRecords = db.patients.filter((p) => p.user_id === session.userId);
    const patientIds = new Set(patientRecords.map((p) => p.id));

    const links = db.clinic_patients
      .filter((cp) => patientIds.has(cp.patient_id))
      .map((cp) => ({
        ...cp,
        clinic_name: db.clinics.find((c) => c.id === cp.clinic_id)?.name ?? "Clinic",
        clinic_city: db.clinics.find((c) => c.id === cp.clinic_id)?.city ?? "",
        whatsapp_consent:
          db.patient_consents.find(
            (pc) =>
              pc.clinic_id === cp.clinic_id &&
              pc.patient_id === cp.patient_id &&
              pc.channel === "whatsapp"
          )?.status ?? "pending",
      }));

    const appointments = db.appointments
      .filter((a) => patientIds.has(a.patient_id))
      .map((a) => ({
        ...a,
        clinic_name: db.clinics.find((c) => c.id === a.clinic_id)?.name ?? "Clinic",
        doctor_name: db.doctors.find((d) => d.id === a.doctor_id)?.full_name ?? "Doctor",
      }));

    const followups = db.followups
      .filter((f) => patientIds.has(f.patient_id))
      .map((f) => ({
        id: f.id,
        clinic_id: f.clinic_id,
        followup_date: f.followup_date,
        reason_summary: f.reason_summary,
        status: f.status,
        clinic_name: db.clinics.find((c) => c.id === f.clinic_id)?.name ?? "Clinic",
      }));

    return NextResponse.json({
      profile: patientRecords[0] ?? null,
      clinics: links,
      appointments,
      followups,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const consentSchema = z.object({
  clinicId: z.string().min(1),
  patientId: z.string().min(1),
  status: z.enum(["granted", "withdrawn"]),
});

export async function PATCH(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["patient"]);
    const parsed = consentSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid consent request." }, { status: 400 });
    }

    const db = getStore();
    const pat = db.patients.find(
      (p) => p.id === parsed.data.patientId && p.user_id === session.userId
    );
    if (!pat) {
      return NextResponse.json({ error: "Unauthorized patient record." }, { status: 403 });
    }

    const consent = db.patient_consents.find(
      (pc) =>
        pc.clinic_id === parsed.data.clinicId &&
        pc.patient_id === pat.id &&
        pc.channel === "whatsapp"
    );
    if (consent) {
      consent.status = parsed.data.status;
      consent.withdrawn_at =
        parsed.data.status === "withdrawn" ? new Date().toISOString() : null;
      consent.granted_at =
        parsed.data.status === "granted" ? new Date().toISOString() : consent.granted_at;
      consent.updated_at = new Date().toISOString();
    }

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId: parsed.data.clinicId,
      action: `consent.${parsed.data.status}_portal`,
      entityType: "patient_consent",
      entityId: pat.id,
    });

    commitStore();
    return NextResponse.json({ ok: true, consent });
  } catch (err) {
    return handleApiError(err);
  }
}
