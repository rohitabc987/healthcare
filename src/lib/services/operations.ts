import { generateId } from "@/lib/auth/crypto";
import { commitStore, getStore } from "@/lib/repositories";
import { toMinutes } from "@/lib/utils";
import { sendClinicWhatsAppMessage } from "./whatsapp";
import { recordAuditLog } from "./audit";
import type { AppointmentRecord, FollowupRecord } from "@/lib/types";

export function checkAppointmentOverlap(params: {
  clinicId: string;
  doctorId: string;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  excludeAppointmentId?: string;
}): AppointmentRecord | null {
  const db = getStore();
  const clinic = db.clinics.find((c) => c.id === params.clinicId);
  if (clinic?.allow_overlapping_appointments) return null;

  const newStart = toMinutes(params.startTime);
  const newEnd = toMinutes(params.endTime);

  return (
    db.appointments.find((a) => {
      if (a.clinic_id !== params.clinicId) return false;
      if (a.doctor_id !== params.doctorId) return false;
      if (a.appointment_date !== params.appointmentDate) return false;
      if (a.status === "cancelled" || a.status === "no_show") return false;
      if (params.excludeAppointmentId && a.id === params.excludeAppointmentId) {
        return false;
      }
      const existingStart = toMinutes(a.start_time);
      const existingEnd = toMinutes(a.end_time);
      return newStart < existingEnd && newEnd > existingStart;
    }) ?? null
  );
}

export function scheduleFollowupWithReminder(input: {
  clinicId: string;
  patientId: string;
  doctorId: string;
  appointmentId?: string | null;
  followupDate: string;
  reasonSummary: string;
  clinicalNote?: string | null;
  createdBy: string;
  isDemo?: boolean;
}): FollowupRecord {
  const db = getStore();
  const clinic = db.clinics.find((c) => c.id === input.clinicId);
  const hoursBefore = clinic?.reminder_hours_before ?? 24;
  const nowIso = new Date().toISOString();

  const followup: FollowupRecord = {
    id: generateId(),
    clinic_id: input.clinicId,
    patient_id: input.patientId,
    doctor_id: input.doctorId,
    appointment_id: input.appointmentId ?? null,
    followup_date: input.followupDate,
    reason_summary: input.reasonSummary,
    clinical_note: input.clinicalNote ?? null,
    status: "upcoming",
    patient_response: null,
    booked_appointment_id: null,
    created_by: input.createdBy,
    is_demo: Boolean(input.isDemo ?? clinic?.is_demo),
    created_at: nowIso,
    updated_at: nowIso,
  };
  db.followups.unshift(followup);

  const followupTs = new Date(`${input.followupDate}T09:00:00Z`).getTime();
  const stages: Array<{ stage: "one_day_before" | "due_date"; ts: number }> = [
    {
      stage: "one_day_before",
      ts: Math.max(Date.now() - 1000, followupTs - hoursBefore * 3600 * 1000),
    },
    {
      stage: "due_date",
      ts: Math.max(Date.now() + 60_000, followupTs),
    },
  ];

  for (const item of stages) {
    const dedupeKey = `${followup.id}:${item.stage}`;
    if (db.followup_reminders.some((r) => r.dedupe_key === dedupeKey)) continue;
    db.followup_reminders.unshift({
      id: generateId(),
      followup_id: followup.id,
      clinic_id: input.clinicId,
      patient_id: input.patientId,
      scheduled_for: new Date(item.ts).toISOString(),
      stage: item.stage,
      dedupe_key: dedupeKey,
      channel: "whatsapp",
      template_name: "followup_reminder_v2",
      status: "scheduled",
      sent_at: null,
      message_id: null,
      error_message: null,
      created_at: nowIso,
      updated_at: nowIso,
    });
  }

  commitStore();
  return followup;
}

/**
 * Processes due follow-up reminders. Respects patient consent withdrawal and
 * only sends generic administrative follow-up reminders (never clinical diagnoses).
 */
export async function processDueFollowupReminders(params: {
  clinicId?: string;
  actorUserId: string | null;
  actorRole: string;
}) {
  const db = getStore();
  const now = Date.now();
  const due = db.followup_reminders.filter((r) => {
    if (r.status !== "scheduled") return false;
    if (params.clinicId && r.clinic_id !== params.clinicId) return false;
    return new Date(r.scheduled_for).getTime() <= now;
  });

  let sentCount = 0;
  let skippedNoConsent = 0;
  let failedCount = 0;

  for (const reminder of due) {
    const clinic = db.clinics.find((c) => c.id === reminder.clinic_id);
    const patient = db.patients.find((p) => p.id === reminder.patient_id);
    const followup = db.followups.find((f) => f.id === reminder.followup_id);

    if (!clinic || !patient || !followup) {
      reminder.status = "failed";
      reminder.error_message = "Associated clinic, patient, or follow-up missing.";
      failedCount += 1;
      continue;
    }

    // Do not send reminders if follow-up OR its booked follow-up appointment is already completed/cancelled
    const bookedFollowupAppt = followup.booked_appointment_id
      ? db.appointments.find((a) => a.id === followup.booked_appointment_id)
      : null;
    if (
      followup.status === "completed" ||
      followup.status === "cancelled" ||
      bookedFollowupAppt?.status === "completed" ||
      bookedFollowupAppt?.status === "cancelled"
    ) {
      reminder.status = "cancelled";
      reminder.error_message = "Skipped because follow-up or appointment is already completed/cancelled.";
      reminder.updated_at = new Date().toISOString();
      continue;
    }

    // Prevent duplicate delivery if another identical dedupe_key was already sent
    if (
      reminder.dedupe_key &&
      db.followup_reminders.some(
        (other) =>
          other.id !== reminder.id &&
          other.dedupe_key === reminder.dedupe_key &&
          other.status === "sent"
      )
    ) {
      reminder.status = "cancelled";
      reminder.error_message = "Duplicate reminder prevented.";
      reminder.updated_at = new Date().toISOString();
      continue;
    }

    const consent = db.patient_consents.find(
      (pc) =>
        pc.clinic_id === clinic.id &&
        pc.patient_id === patient.id &&
        pc.channel === "whatsapp"
    );

    if (consent && consent.status === "withdrawn") {
      reminder.status = "skipped_no_consent";
      reminder.error_message = "Patient withdrew WhatsApp consent.";
      reminder.updated_at = new Date().toISOString();
      skippedNoConsent += 1;
      continue;
    }

    try {
      const body = `Hello ${patient.full_name}, this is a friendly reminder from ${clinic.name} regarding your upcoming follow-up visit scheduled for ${followup.followup_date}. Reply YES to request an appointment or STOP to opt out.`;
      const res = await sendClinicWhatsAppMessage({
        clinicId: clinic.id,
        patientId: patient.id,
        senderUserId: params.actorUserId || "system",
        senderRole: params.actorRole,
        messageType: "template",
        templateName: "followup_reminder_v2",
        templateParams: [patient.full_name, clinic.name, followup.followup_date],
        body,
        forceDemo: clinic.is_demo,
      });

      const ts = new Date().toISOString();
      reminder.status = "sent";
      reminder.sent_at = ts;
      reminder.message_id = res.message.id;
      reminder.updated_at = ts;

      if (followup.status === "upcoming" || followup.status === "overdue") {
        followup.status = "reminder_sent";
        followup.updated_at = ts;
      }
      sentCount += 1;
    } catch (err) {
      reminder.status = "failed";
      reminder.error_message = err instanceof Error ? err.message : "Send failure";
      reminder.updated_at = new Date().toISOString();
      failedCount += 1;
    }
  }

  recordAuditLog({
    actorUserId: params.actorUserId,
    actorRole: params.actorRole,
    clinicId: params.clinicId ?? null,
    action: "followups.reminders_processed",
    entityType: "followup_reminder",
    metadata: { due: due.length, sentCount, skippedNoConsent, failedCount },
  });

  commitStore();
  return { processed: due.length, sentCount, skippedNoConsent, failedCount };
}
