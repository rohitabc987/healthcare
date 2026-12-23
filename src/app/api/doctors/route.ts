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

const createDoctorSchema = z.object({
  fullName: z.string().min(2).max(120),
  specialization: z.string().min(2).max(120),
  registrationNumber: z.string().max(60).optional(),
  qualification: z.string().max(120).optional(),
  consultationFeeInr: z.number().int().min(0).max(50000).default(500),
});

export async function GET() {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);
    await hydratePilotDb(["doctors", "doctor_availability"]);
    const db = getStore();
    const doctors = db.doctors
      .filter((d) => d.clinic_id === clinicId)
      .map((d) => ({
        ...d,
        availability: db.doctor_availability.filter((a) => a.doctor_id === d.id),
      }));
    return NextResponse.json({ doctors });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "super_admin"]);
    const clinicId = requireClinicContext(session);

    const parsed = createDoctorSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid doctor details." }, { status: 400 });
    }

    await hydratePilotDb(["doctors", "doctor_availability"]);
    const db = getStore();
    const nowIso = new Date().toISOString();
    const doctor = {
      id: generateId(),
      clinic_id: clinicId,
      user_id: null,
      full_name: parsed.data.fullName.trim(),
      registration_number: parsed.data.registrationNumber?.trim() || null,
      specialization: parsed.data.specialization.trim(),
      qualification: parsed.data.qualification?.trim() || null,
      consultation_fee_inr: parsed.data.consultationFeeInr,
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    };
    db.doctors.push(doctor);
    // Default Mon-Fri morning availability
    [1, 2, 3, 4, 5].forEach((day) => {
      db.doctor_availability.push({
        id: generateId(),
        clinic_id: clinicId,
        doctor_id: doctor.id,
        day_of_week: day,
        start_time: "09:30",
        end_time: "13:30",
        slot_duration_minutes: 15,
        is_active: true,
      });
    });

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId,
      action: "doctor.created",
      entityType: "doctor",
      entityId: doctor.id,
    });
    commitStore();
    await flushPilotDb(["doctors", "doctor_availability", "audit_logs"]);
    return NextResponse.json({ doctor }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
