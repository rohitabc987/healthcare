import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId, generateShortId } from "@/lib/auth/crypto";
import { assertRole, handleApiError, requireSession } from "@/lib/auth/guards";
import { getServerConfig } from "@/lib/env";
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
  clinicName: z.string().trim().min(2, "Clinic name must be at least 2 characters.").max(120),
  organizationType: z.enum(["clinic", "hospital"]).default("clinic"),
  city: z.string().trim().min(2, "City must be at least 2 characters.").max(60),
  state: z.string().trim().min(2, "State must be at least 2 characters.").max(60).default("Uttar Pradesh"),
  address: z.string().trim().min(3, "Address must be at least 3 characters.").max(240),
  phone: z.string().trim().min(10, "Enter a valid 10-digit mobile number.").max(20),
  specialization: z.string().trim().max(100).optional().default(""),
  ownerName: z.string().trim().max(100).optional().default(""),
  email: z.string().trim().email("Enter a valid email address.").optional().or(z.literal("")),
  registrationNumber: z.string().trim().max(60).optional().default(""),
  inquiryId: z.string().optional(),
});

/**
 * POST /api/admin/clinics
 * Super Admin ONLY endpoint to onboard a new clinic (or hospital) and its
 * primary login account. Doctor details are optional and can be added later.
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
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          error: firstIssue?.message || "Please check all required clinic fields.",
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
    const normalizedPhone = normalizePhone(parsed.data.phone);
    const email = parsed.data.email?.trim().toLowerCase() || "";
    const clinicName = parsed.data.clinicName.trim();
    const ownerName = parsed.data.ownerName?.trim() || "";
    const specialization = parsed.data.specialization?.trim() || "General Medicine";
    const accountFullName = ownerName || clinicName;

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
    const clinicId = generateShortId(8);
    const ownerUserId = generateShortId(8);
    const doctorId = ownerName ? generateShortId(8) : null;

    let clinicCode = generateClinicCode(clinicName, parsed.data.city);
    while (db.clinics.some((c) => c.clinic_code === clinicCode)) {
      clinicCode = generateClinicCode(clinicName, parsed.data.city);
    }

    const clinic = {
      id: clinicId,
      clinic_code: clinicCode,
      name: clinicName,
      organization_type: parsed.data.organizationType,
      city: parsed.data.city.trim(),
      state: parsed.data.state.trim(),
      address: parsed.data.address.trim(),
      phone: normalizedPhone,
      email,
      specialization,
      status: "active" as const,
      whatsapp_phone_number_id: null,
      created_at: nowIso,
      updated_at: nowIso,
    };

    const doctor = doctorId
      ? {
          id: doctorId,
          clinic_id: clinicId,
          user_id: ownerUserId,
          full_name: ownerName,
          registration_number: parsed.data.registrationNumber?.trim() || null,
          specialization,
          qualification: null,
          consultation_fee_inr: 0,
          is_active: true,
          created_at: nowIso,
          updated_at: nowIso,
        }
      : null;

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
      full_name: accountFullName,
      phone: normalizedPhone,
      role: "clinic_owner",
      clinic_id: clinicId,
      ...(doctorId ? { doctor_id: doctorId } : {}),
      search_tokens: buildUserSearchTokens({
        userId: ownerUserId,
        fullName: accountFullName,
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
      title: parsed.data.organizationType === "hospital" ? "Hospital Admin" : "Clinic Admin",
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    });
    if (doctor) {
      db.doctors.push(doctor);
    }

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
        organizationType: parsed.data.organizationType,
        city: clinic.city,
        ownerPhone: normalizedPhone,
        doctorCreated: Boolean(doctor),
        inquiryId: parsed.data.inquiryId ?? null,
      },
    });

    commitStore();
    await flushPilotDb([
      "clinics",
      "users",
      "user_roles",
      "clinic_staff",
      ...(doctor ? (["doctors"] as const) : []),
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
