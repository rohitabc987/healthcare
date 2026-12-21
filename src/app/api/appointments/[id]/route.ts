import { NextResponse } from "next/server";
import { z } from "zod";
import {
  assertClinicOwnership,
  assertRole,
  handleApiError,
  requireSession,
} from "@/lib/auth/guards";
import { commitStore, getStore } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";
import { checkAppointmentOverlap } from "@/lib/services/operations";
import { sendClinicWhatsAppMessage } from "@/lib/services/whatsapp";

const patchSchema = z.object({
  status: z
    .enum(["requested", "confirmed", "completed", "cancelled", "no_show"])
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

    if (parsed.data.notifyWhatsapp && parsed.data.status === "cancelled") {
      const clinic = db.clinics.find((c) => c.id === appt.clinic_id);
      const patient = db.patients.find((p) => p.id === appt.patient_id);
      if (clinic && patient) {
        try {
          await sendClinicWhatsAppMessage({
            clinicId: clinic.id,
            patientId: patient.id,
            senderUserId: session.userId,
            senderRole: session.role,
            messageType: "template",
            templateName: "appointment_cancellation",
            templateParams: [patient.full_name, clinic.name, appt.appointment_date, appt.start_time],
            body: `Hello ${patient.full_name}, your appointment at ${clinic.name} scheduled for ${appt.appointment_date} at ${appt.start_time} has been cancelled. Reply here if you would like to rebook.`,
            forceDemo: clinic.is_demo,
          });
        } catch {
          // Non-fatal; status change stays saved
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

    return NextResponse.json({ appointment: appt });
  } catch (err) {
    return handleApiError(err);
  }
}
