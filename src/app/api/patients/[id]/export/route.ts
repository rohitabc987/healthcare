import { NextResponse } from "next/server";
import {
  assertRole,
  canViewClinicalRecords,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
import { getStore } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "super_admin"]);
    const clinicId = requireClinicContext(session);
    const { id } = await params;

    const db = getStore();
    const link = db.clinic_patients.find(
      (cp) => cp.clinic_id === clinicId && cp.patient_id === id
    );
    if (!link) {
      return NextResponse.json({ error: "Patient not found in your clinic." }, { status: 404 });
    }
    const patient = db.patients.find((p) => p.id === id);
    const includeClinical = canViewClinicalRecords(session.role);

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId,
      action: "patient.record_exported",
      entityType: "patient",
      entityId: id,
    });

    const payload = {
      exportedAt: new Date().toISOString(),
      clinicId,
      patient,
      clinicRelationship: link,
      consents: db.patient_consents.filter(
        (c) => c.clinic_id === clinicId && c.patient_id === id
      ),
      appointments: db.appointments.filter(
        (a) => a.clinic_id === clinicId && a.patient_id === id
      ),
      followups: db.followups
        .filter((f) => f.clinic_id === clinicId && f.patient_id === id)
        .map((f) => ({
          ...f,
          clinical_note: includeClinical ? f.clinical_note : undefined,
        })),
      communications: db.messages.filter(
        (m) => m.clinic_id === clinicId && m.patient_id === id
      ),
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="patient-${link.clinic_patient_code}.json"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
