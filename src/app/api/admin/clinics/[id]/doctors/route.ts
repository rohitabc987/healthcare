import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId } from "@/lib/auth/crypto";
import { assertRole, handleApiError, requireSession } from "@/lib/auth/guards";
import { getServerConfig, isDemoMode } from "@/lib/env";
import { commitStore, firestoreSetDoc, getStore } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";
import { normalizePhone } from "@/lib/utils";

const schema = z.object({
  fullName: z.string().min(2).max(120),
  specialization: z.string().min(2).max(120).default("General Medicine"),
  phone: z.string().min(10).max(20),
  registrationNumber: z.string().max(60).optional(),
  qualification: z.string().max(120).optional(),
  consultationFeeInr: z.number().int().min(0).max(50000).default(500),
});

/**
 * POST /api/admin/clinics/[id]/doctors
 * Super Admin ONLY endpoint to onboard an additional doctor under a clinic.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    assertRole(session, ["super_admin"]);
    const { id: clinicId } = await params;

    const db = getStore();
    const clinic = db.clinics.find((c) => c.id === clinicId);
    if (!clinic) {
      return NextResponse.json({ error: "Clinic not found." }, { status: 404 });
    }

    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid doctor details." }, { status: 400 });
    }

    const normalizedPhone = normalizePhone(parsed.data.phone);
    if (db.users.some((u) => u.phone && normalizePhone(u.phone) === normalizedPhone)) {
      return NextResponse.json(
        { error: "A user with this mobile number already exists." },
        { status: 409 }
      );
    }

    const nowIso = new Date().toISOString();
    const userId = generateId();
    const doctorId = generateId();
    const demoFlag = isDemoMode();

    const doctor = {
      id: doctorId,
      clinic_id: clinicId,
      user_id: userId,
      full_name: parsed.data.fullName.trim(),
      registration_number: parsed.data.registrationNumber?.trim() || null,
      specialization: parsed.data.specialization.trim(),
      qualification: parsed.data.qualification?.trim() || null,
      consultation_fee_inr: parsed.data.consultationFeeInr,
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    };

    if (getServerConfig().appMode === "production") {
      await firestoreSetDoc("users", userId, {
        id: userId,
        phone: normalizedPhone,
        email: `${normalizedPhone}@phone.local`,
        full_name: parsed.data.fullName.trim(),
        role: "doctor",
        clinic_id: clinicId,
        clinic_name: clinic.name,
        clinic_code: clinic.clinic_code,
        is_active: true,
        is_demo: false,
        created_at: nowIso,
        updated_at: nowIso,
      });
      await firestoreSetDoc("doctors", doctorId, doctor);
    }

    db.users.push({
      id: userId,
      email: `${normalizedPhone}@phone.local`,
      full_name: parsed.data.fullName.trim(),
      phone: normalizedPhone,
      password_hash: null,
      is_active: true,
      is_demo: demoFlag,
      last_login_at: null,
      created_at: nowIso,
      updated_at: nowIso,
    });
    db.user_roles.push({
      id: generateId(),
      user_id: userId,
      role: "doctor",
      clinic_id: clinicId,
      created_at: nowIso,
    });
    db.clinic_staff.push({
      id: generateId(),
      clinic_id: clinicId,
      user_id: userId,
      staff_role: "doctor",
      title: parsed.data.specialization.trim(),
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    });
    db.doctors.push(doctor);

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId,
      action: "doctor.onboarded_by_admin",
      entityType: "doctor",
      entityId: doctorId,
      metadata: { phone: normalizedPhone },
    });

    commitStore();
    return NextResponse.json({ doctor, userPhone: normalizedPhone }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
