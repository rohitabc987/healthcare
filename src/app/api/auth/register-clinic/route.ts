import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId } from "@/lib/auth/crypto";
import { attachSessionCookie, buildSessionPayload } from "@/lib/auth/session";
import { getServerConfig, isDemoMode } from "@/lib/env";
import {
  commitStore,
  firestoreSetDoc,
  getStore,
  syncFirebaseUserClaims,
} from "@/lib/repositories";
import { verifyFirebasePhoneIdToken } from "@/lib/auth/otp";
import { recordAuditLog } from "@/lib/services/audit";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { generateClinicCode, normalizePhone } from "@/lib/utils";

const registerSchema = z.object({
  clinicName: z.string().min(3).max(120),
  city: z.string().min(2).max(60),
  state: z.string().min(2).max(60).default("Uttar Pradesh"),
  address: z.string().min(5).max(240),
  phone: z.string().min(10).max(20),
  specialization: z.string().min(2).max(100),
  ownerName: z.string().min(2).max(100),
  email: z.string().email().optional().or(z.literal("")),
  firebaseIdToken: z.string().optional(),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`register:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again later." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const cfg = getServerConfig();
  let normalizedPhone = normalizePhone(parsed.data.phone);
  let userId = generateId();

  if (cfg.appMode === "production") {
    if (!parsed.data.firebaseIdToken) {
      return NextResponse.json(
        { error: "Verify your mobile number via Firebase OTP before registering." },
        { status: 400 }
      );
    }
    const verified = await verifyFirebasePhoneIdToken(parsed.data.firebaseIdToken);
    normalizedPhone = verified.phone;
    userId = verified.uid;
  }

  const nowIso = new Date().toISOString();
  const demoFlag = isDemoMode();
  const email =
    parsed.data.email?.trim().toLowerCase() || `${normalizedPhone}@phone.local`;

  const db = getStore();
  if (
    demoFlag &&
    db.users.some((u) => u.phone && normalizePhone(u.phone) === normalizedPhone)
  ) {
    return NextResponse.json(
      { error: "An account with this mobile number already exists. Please sign in with OTP." },
      { status: 409 }
    );
  }

  const clinicId = generateId();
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

  if (cfg.appMode === "production") {
    await firestoreSetDoc("clinics", clinicId, clinic);
    await firestoreSetDoc("users", userId, {
      id: userId,
      phone: normalizedPhone,
      email,
      full_name: parsed.data.ownerName.trim(),
      role: "clinic_owner",
      clinic_id: clinicId,
      clinic_name: clinic.name,
      clinic_code: clinicCode,
      is_active: true,
      is_demo: false,
      created_at: nowIso,
      updated_at: nowIso,
    });
    await firestoreSetDoc("doctors", doctorId, {
      id: doctorId,
      clinic_id: clinicId,
      user_id: userId,
      full_name: parsed.data.ownerName.trim(),
      specialization: parsed.data.specialization.trim(),
      consultation_fee_inr: 500,
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    });
    await syncFirebaseUserClaims(userId, {
      role: "clinic_owner",
      clinicId,
    });
  } else {
    db.clinics.unshift(clinic);
    db.users.push({
      id: userId,
      email,
      full_name: parsed.data.ownerName.trim(),
      phone: normalizedPhone,
      password_hash: null,
      is_active: true,
      is_demo: demoFlag,
      last_login_at: nowIso,
      created_at: nowIso,
      updated_at: nowIso,
    });
    db.user_roles.push({
      id: generateId(),
      user_id: userId,
      role: "clinic_owner",
      clinic_id: clinicId,
      created_at: nowIso,
    });
    db.clinic_staff.push({
      id: generateId(),
      clinic_id: clinicId,
      user_id: userId,
      staff_role: "clinic_owner",
      title: "Clinic Owner",
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    });
    db.doctors.push({
      id: doctorId,
      clinic_id: clinicId,
      user_id: userId,
      full_name: parsed.data.ownerName.trim(),
      registration_number: null,
      specialization: parsed.data.specialization.trim(),
      qualification: null,
      consultation_fee_inr: 500,
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    });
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
    recordAuditLog({
      actorUserId: userId,
      actorRole: "clinic_owner",
      clinicId,
      action: "clinic.registered",
      entityType: "clinic",
      entityId: clinicId,
      metadata: { clinicCode, city: clinic.city, isDemo: demoFlag },
      ipAddress: ip,
    });
    commitStore();
  }

  const session = buildSessionPayload({
    userId,
    email,
    fullName: parsed.data.ownerName.trim(),
    role: "clinic_owner",
    clinicId,
    clinicName: clinic.name,
    clinicCode,
    isDemo: demoFlag,
  });

  const response = NextResponse.json(
    {
      clinic: {
        id: clinicId,
        clinic_code: clinicCode,
        name: clinic.name,
        city: clinic.city,
      },
      redirectTo: "/dashboard",
    },
    { status: 201 }
  );
  attachSessionCookie(response, session);
  return response;
}
