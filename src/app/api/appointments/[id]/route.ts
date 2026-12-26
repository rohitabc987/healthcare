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
import { checkAppointmentOverlap } from "@/lib/services/operations";
import { sendClinicWhatsAppMessage } from "@/lib/services/whatsapp";

const patchSchema = z.object({
  status: z
    .enum(["requested", "confirmed", "completed", "cancelled", "rejected", "no_show"])
    .optional(),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  cancellationReason: z.string().max(300).optional(),
  notifyWhatsapp: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const { id } = await params;

    await hydratePilotDb([
      "clinics",
      "doctors",
      "patients",
      "patient_consents",
      "appointments",
      "conversations",
      "messages",
    ]);
    const db = getStore();
    const appt = db.appointments.find((a) => a.id === id);
    if (!appt) {
      return NextResponse.json({ error: "Appointment not found." }, { status: 404 });
    }
    assertClinicOwnership(session, appt.clinic_id);

    const parsed = patchSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
    }

    const nextDate = parsed.data.appointmentDate ?? appt.appointment_date;
    const nextStart = parsed.data.startTime ?? appt.start_time;
    const nextEnd = parsed.data.endTime ?? appt.end_time;

    if (parsed.data.appointmentDate || parsed.data.startTime || parsed.data.endTime) {
      if (nextEnd <= nextStart) {
        return NextResponse.json(
          { error: "End time must be after start time." },
          { status: 400 }
        );
      }
      const conflict = checkAppointmentOverlap({
        clinicId: appt.clinic_id,
        doctorId: appt.doctor_id,
        appointmentDate: nextDate,
        startTime: nextStart,
        endTime: nextEnd,
        excludeAppointmentId: appt.id,
      });
      if (conflict) {
        return NextResponse.json(
          { error: "Reschedule conflicts with another appointment for this doctor." },
          { status: 409 }
        );
      }
      appt.appointment_date = nextDate;
      appt.start_time = nextStart;
      appt.end_time = nextEnd;
    }

    if (parsed.data.status) appt.status = parsed.data.status;
    if (parsed.data.cancellationReason !== undefined) {
      appt.cancellation_reason = parsed.data.cancellationReason;
    }
    appt.updated_at = new Date().toISOString();
    commitStore();

    const wasRescheduled = Boolean(
      parsed.data.appointmentDate || parsed.data.startTime || parsed.data.endTime
    );
    if (
      parsed.data.notifyWhatsapp &&
      (wasRescheduled ||
        parsed.data.status === "confirmed" ||
        parsed.data.status === "cancelled" ||
        parsed.data.status === "rejected")
    ) {
      const clinic = db.clinics.find((c) => c.id === appt.clinic_id);
      const patient = db.patients.find((p) => p.id === appt.patient_id);
      const doctor = db.doctors.find((d) => d.id === appt.doctor_id);
      if (clinic && patient) {
        let messageBody = "";
        let templateName = "appointment_confirmation";
        if (parsed.data.status === "cancelled" || parsed.data.status === "rejected") {
          templateName = "appointment_cancellation";
          messageBody = `Hello ${patient.full_name}, your appointment request at ${clinic.name} for ${appt.appointment_date} at ${appt.start_time} could not be confirmed (${parsed.data.status}). Reply MENU to request another time.`;
        } else if (wasRescheduled) {
          messageBody = `Hello ${patient.full_name}, your appointment at ${clinic.name} with ${doctor?.full_name || "your doctor"} has been rescheduled to ${appt.appointment_date} at ${appt.start_time}. Reply MENU if you need changes.`;
        } else {
          messageBody = `Hello ${patient.full_name}, your appointment at ${clinic.name} with ${doctor?.full_name || "your doctor"} is confirmed for ${appt.appointment_date} at ${appt.start_time}. Reply MENU if you need to reschedule.`;
        }

        const templateParams =
          templateName === "appointment_cancellation"
            ? [
                patient.full_name,
                clinic.name,
                appt.appointment_date,
                appt.start_time,
              ]
            : [
                patient.full_name,
                clinic.name,
                doctor?.full_name || "your doctor",
                appt.appointment_date,
                appt.start_time,
              ];

        try {
          await sendClinicWhatsAppMessage({
            clinicId: clinic.id,
            patientId: patient.id,
            senderUserId: session.userId,
            senderRole: session.role,
            messageType: "template",
            templateName,
            templateParams,
            body: messageBody,
            forceDemo: clinic.is_demo,
          });
        } catch {
          // Non-fatal; status update remains saved
        }
      }
    }

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId: appt.clinic_id,
      action: "appointment.updated",
      entityType: "appointment",
      entityId: appt.id,
      metadata: { status: appt.status },
    });
    await flushPilotDb(["appointments", "conversations", "messages", "audit_logs"]);

    return NextResponse.json({ appointment: appt });
  } catch (err) {
    return handleApiError(err);
  }
}
