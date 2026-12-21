import { NextResponse } from "next/server";
import {
  assertRole,
  canViewClinicalRecords,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
import { getServerConfig } from "@/lib/env";
import { getStore } from "@/lib/repositories";
import { isWithin24Hours } from "@/lib/utils";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);
    const url = new URL(request.url);
    const search = (url.searchParams.get("q") || "").trim().toLowerCase();
    const filter = url.searchParams.get("filter") || "all";

    const db = getStore();
    const clinic = db.clinics.find((c) => c.id === clinicId);
    const includeClinical = canViewClinicalRecords(session.role);

    const conversations = db.conversations
      .filter((c) => c.clinic_id === clinicId)
      .map((c) => {
        const patient = db.patients.find((p) => p.id === c.patient_id);
        const link = db.clinic_patients.find(
          (cp) => cp.clinic_id === clinicId && cp.patient_id === c.patient_id
        );
        const consent = db.patient_consents.find(
          (pc) =>
            pc.clinic_id === clinicId &&
            pc.patient_id === c.patient_id &&
            pc.channel === "whatsapp"
        );
        const appointments = db.appointments
          .filter((a) => a.clinic_id === clinicId && a.patient_id === c.patient_id)
          .sort((a, b) => b.appointment_date.localeCompare(a.appointment_date))
          .slice(0, 5);
        const followups = db.followups
          .filter((f) => f.clinic_id === clinicId && f.patient_id === c.patient_id)
          .sort((a, b) => b.followup_date.localeCompare(a.followup_date))
          .slice(0, 5)
          .map((f) => ({
            ...f,
            clinical_note: includeClinical ? f.clinical_note : null,
          }));
        const messages = db.messages
          .filter((m) => m.conversation_id === c.id && m.clinic_id === clinicId)
          .sort((a, b) => a.sent_at.localeCompare(b.sent_at));

        return {
          ...c,
          within24hWindow: isWithin24Hours(c.last_inbound_at),
          patient: patient
            ? {
                id: patient.id,
                full_name: patient.full_name,
                phone: patient.phone,
                age: patient.age,
                gender: patient.gender,
                clinic_patient_code: link?.clinic_patient_code ?? "—",
                onboarding_state: link?.onboarding_state ?? "confirmed",
                registered_via: link?.registered_via ?? "manual",
                consent_status: consent?.status ?? "pending",
              }
            : null,
          appointments,
          followups,
          messages,
        };
      })
      .filter((c) => {
        if (filter === "unread" && c.unread_count === 0) return false;
        if (filter === "pending" && c.status !== "pending_clinic_confirm") return false;
        if (filter === "demo" && !c.is_demo) return false;
        if (search) {
          const hay = `${c.patient?.full_name ?? ""} ${c.whatsapp_phone} ${c.last_message_preview}`.toLowerCase();
          return hay.includes(search);
        }
        return true;
      })
      .sort((a, b) => b.last_message_at.localeCompare(a.last_message_at));

    return NextResponse.json({
      clinic: clinic
        ? { id: clinic.id, name: clinic.name, clinic_code: clinic.clinic_code }
        : null,
      whatsappMode: getServerConfig().whatsappMode,
      conversations,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
