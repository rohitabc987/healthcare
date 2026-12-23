import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId, generateShortId } from "@/lib/auth/crypto";
import { assertRole, handleApiError, requireSession } from "@/lib/auth/guards";
import { getServerConfig, isDemoMode } from "@/lib/env";
import {
  commitStore,
  flushPilotDb,
  getStore,
  hydratePilotDb,
  syncFirebaseUserClaims,
} from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";
import { buildUserSearchTokens } from "@/lib/services/patient-identity";
import { generateClinicCode, normalizePhone } from "@/lib/utils";

const onboardSchema = z.object({
  clinicName: z.string().min(3).max(120),
  city: z.string().min(2).max(60),
  state: z.string().min(2).max(60).default("Uttar Pradesh"),
  address: z.string().min(5).max(240),
  phone: z.string().min(10).max(20),
  specialization: z.string().min(2).max(100).default("General Medicine"),
  ownerName: z.string().min(2).max(100),
  email: z.string().email().optional().or(z.literal("")),
  consultationFeeInr: z.number().int().min(0).max(50000).default(500),
  registrationNumber: z.string().max(60).optional(),
  inquiryId: z.string().optional(),
});

/**
 * POST /api/admin/clinics
 * Super Admin ONLY endpoint to onboard a new clinic and its lead doctor/owner.
 * Public self-serve signup is intentionally disabled during the pilot.
 */
export async function POST(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["super_admin"]);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const parsed = onboardSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please check all required clinic and owner fields.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    await hydratePilotDb([
      "clinics",
      "users",
      "user_roles",
      "clinic_staff",
      "doctors",
      "subscription_plans",
      "clinic_subscriptions",
      "contact_inquiries",
      "audit_logs",
    ]);
    const db = getStore();
    const cfg = getServerConfig();
    const demoFlag = isDemoMode();
    const normalizedPhone = normalizePhone(parsed.data.phone);
    const email = parsed.data.email?.trim().toLowerCase() || "";

    if (
      db.users.some((u) => u.phone && normalizePhone(u.phone) === normalizedPhone)
    ) {
      return NextResponse.json(
        {
          error:
            "A user account with this mobile number already exists. Use a different mobile number.",
        },
        { status: 409 }
      );
    }

    const nowIso = new Date().toISOString();
    const clinicId = generateId();
    const ownerUserId = generateShortId(8);
    const doctorId = generateId();

    let clinicCode = generateClinicCode(parsed.data.clinicName, parsed.data.city);
    while (db.clinics.some((c) => c.clinic_code === clinicCode)) {
      clinicCode = generateClinicCode(parsed.data.clinicName, parsed.data.city);
    }

    const clinic = {
      id: clinicId,
      clinic_code: clinicCode,
      name: parsed.data.clinicName.trim(),
      city: parsed.data.city.trim(),
      state: parsed.data.state.trim(),
      address: parsed.data.address.trim(),
      phone: normalizedPhone,
      email,
      specialization: parsed.data.specialization.trim(),
      status: "active" as const,
      whatsapp_phone_number_id: null,
      reminder_hours_before: 24,
      slot_duration_minutes: 15,
      allow_overlapping_appointments: false,
      is_demo: demoFlag,
      created_at: nowIso,
      updated_at: nowIso,
    };

    const doctor = {
      id: doctorId,
      clinic_id: clinicId,
      user_id: ownerUserId,
      full_name: parsed.data.ownerName.trim(),
      registration_number: parsed.data.registrationNumber?.trim() || null,
      specialization: parsed.data.specialization.trim(),
      qualification: null,
      consultation_fee_inr: parsed.data.consultationFeeInr,
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    };

    if (cfg.appMode === "production") {
      try {
        await syncFirebaseUserClaims(ownerUserId, {
          role: "clinic_owner",
          clinicId,
        });
      } catch {
        // Claim will be attached automatically on first Firebase Phone OTP login
      }
    }

    db.clinics.unshift(clinic);
    db.users.push({
      id: ownerUserId,
      email,
      full_name: parsed.data.ownerName.trim(),
      phone: normalizedPhone,
      role: "clinic_owner",
      clinic_id: clinicId,
      doctor_id: doctorId,
      search_tokens: buildUserSearchTokens({
        userId: ownerUserId,
        fullName: parsed.data.ownerName.trim(),
        phone: normalizedPhone,
        email,
      }),
      is_active: true,
      last_login_at: null,
      created_at: nowIso,
      updated_at: nowIso,
    });
    db.user_roles.push({
      id: generateId(),
      user_id: ownerUserId,
      role: "clinic_owner",
      clinic_id: clinicId,
      created_at: nowIso,
    });
    db.clinic_staff.push({
      id: generateId(),
      clinic_id: clinicId,
      user_id: ownerUserId,
      staff_role: "clinic_owner",
      title: "Clinic Owner",
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    });
    db.doctors.push(doctor);

    const starterPlan = db.subscription_plans.find((p) => p.code === "starter");
    if (starterPlan) {
      db.clinic_subscriptions.push({
        id: generateId(),
        clinic_id: clinicId,
        plan_id: starterPlan.id,
        status: "trial",
        current_period_start: nowIso,
        current_period_end: new Date(Date.now() + 14 * 86400 * 1000).toISOString(),
      });
    }

    if (parsed.data.inquiryId) {
      const inq = db.contact_inquiries.find((i) => i.id === parsed.data.inquiryId);
      if (inq) inq.status = "closed";
    }

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId,
      action: "clinic.onboarded_by_admin",
      entityType: "clinic",
      entityId: clinicId,
      metadata: {
        clinicCode,
        city: clinic.city,
        ownerPhone: normalizedPhone,
        inquiryId: parsed.data.inquiryId ?? null,
      },
    });

    commitStore();
    await flushPilotDb([
      "clinics",
      "users",
      "user_roles",
      "clinic_staff",
      "doctors",
      "clinic_subscriptions",
      "contact_inquiries",
      "audit_logs",
    ]);

    return NextResponse.json(
      {
        clinic,
        doctor,
        ownerPhone: normalizedPhone,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
