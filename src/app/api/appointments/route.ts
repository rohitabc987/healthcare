import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId } from "@/lib/auth/crypto";
import {
  assertRole,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
import { commitStore, flushPilotDb, getStore, hydratePilotDb } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";
import { checkAppointmentOverlap } from "@/lib/services/operations";
import { sendClinicWhatsAppMessage } from "@/lib/services/whatsapp";

const createSchema = z.object({
  patientId: z.string().min(1),
  doctorId: z.string().min(1),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  appointmentType: z
    .enum(["consultation", "follow_up", "teleconsult", "procedure"])
    .default("consultation"),
  status: z
    .enum(["requested", "confirmed", "completed", "cancelled", "no_show"])
    .default("confirmed"),
  notes: z.string().max(500).optional(),
  sendWhatsappConfirmation: z.boolean().default(false),
});

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);
    const url = new URL(request.url);
    const dateFilter = url.searchParams.get("date") || "";
    const statusFilter = url.searchParams.get("status") || "";

    await hydratePilotDb([
      "clinics",
      "doctors",
      "patients",
      "clinic_patients",
      "patient_consents",
      "appointments",
      "conversations",
      "messages",
    ]);
    const db = getStore();
    const appointments = db.appointments
      .filter((a) => a.clinic_id === clinicId)
      .filter((a) => (!dateFilter ? true : a.appointment_date === dateFilter))
      .filter((a) => (!statusFilter ? true : a.status === statusFilter))
      .sort((a, b) =>
        `${a.appointment_date} ${a.start_time}`.localeCompare(
          `${b.appointment_date} ${b.start_time}`
        )
      )
      .map((a) => ({
        ...a,
        patient_name: db.patients.find((p) => p.id === a.patient_id)?.full_name ?? "Patient",
        patient_phone: db.patients.find((p) => p.id === a.patient_id)?.phone ?? "",
        doctor_name: db.doctors.find((d) => d.id === a.doctor_id)?.full_name ?? "Doctor",
      }));

    return NextResponse.json({ appointments });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);

    const parsed = createSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid appointment details.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (parsed.data.endTime <= parsed.data.startTime) {
      return NextResponse.json(
        { error: "End time must be after start time." },
        { status: 400 }
      );
    }

    await hydratePilotDb([
      "clinics",
      "doctors",
      "patients",
      "clinic_patients",
      "patient_consents",
      "appointments",
      "conversations",
      "messages",
    ]);
    const db = getStore();
    const link = db.clinic_patients.find(
      (cp) => cp.clinic_id === clinicId && cp.patient_id === parsed.data.patientId
    );
    if (!link) {
      return NextResponse.json(
        { error: "Patient is not registered in this clinic." },
        { status: 404 }
      );
    }

    const doctor = db.doctors.find(
      (d) => d.id === parsed.data.doctorId && d.clinic_id === clinicId
    );
    if (!doctor) {
      return NextResponse.json(
        { error: "Doctor not found in this clinic." },
        { status: 404 }
      );
    }

    const conflict = checkAppointmentOverlap({
      clinicId,
      doctorId: parsed.data.doctorId,
      appointmentDate: parsed.data.appointmentDate,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
    });
    if (conflict) {
      return NextResponse.json(
        {
          error: `Scheduling conflict: ${doctor.full_name} already has an appointment from ${conflict.start_time} to ${conflict.end_time} on ${conflict.appointment_date}.`,
        },
        { status: 409 }
      );
    }

    const clinic = db.clinics.find((c) => c.id === clinicId)!;
    const patient = db.patients.find((p) => p.id === parsed.data.patientId)!;
    const nowIso = new Date().toISOString();

    const appointment = {
      id: generateId(),
      clinic_id: clinicId,
      patient_id: patient.id,
      doctor_id: doctor.id,
      appointment_date: parsed.data.appointmentDate,
      start_time: parsed.data.startTime,
      end_time: parsed.data.endTime,
      appointment_type: parsed.data.appointmentType,
      status: parsed.data.status,
      notes: parsed.data.notes?.trim() || null,
      cancellation_reason: null,
      created_by: session.userId,
      is_demo: clinic.is_demo,
      created_at: nowIso,
      updated_at: nowIso,
    };
    db.appointments.unshift(appointment);
    commitStore();

    let whatsappStatus: string | null = null;
    if (parsed.data.sendWhatsappConfirmation) {
      try {
        await sendClinicWhatsAppMessage({
          clinicId,
          patientId: patient.id,
          senderUserId: session.userId,
          senderRole: session.role,
          messageType: "template",
          templateName: "appointment_confirmation",
          templateParams: [
            patient.full_name,
            clinic.name,
            doctor.full_name,
            appointment.appointment_date,
            appointment.start_time,
          ],
          body: `Hello ${patient.full_name}, your appointment at ${clinic.name} with ${doctor.full_name} is confirmed for ${appointment.appointment_date} at ${appointment.start_time}. Reply here if you need to reschedule.`,
          forceDemo: clinic.is_demo,
        });
        whatsappStatus = "sent";
      } catch (err) {
        whatsappStatus = err instanceof Error ? err.message : "failed";
      }
    }

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId,
      action: "appointment.created",
      entityType: "appointment",
      entityId: appointment.id,
    });
    await flushPilotDb(["appointments", "conversations", "messages", "audit_logs"]);

    return NextResponse.json({ appointment, whatsappStatus }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
