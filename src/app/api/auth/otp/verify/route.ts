import { NextResponse } from "next/server";
import { z } from "zod";
import { attachSessionCookie, buildSessionPayload } from "@/lib/auth/session";
import {
  verifyDemoOtpChallenge,
  verifyFirebasePhoneIdToken,
} from "@/lib/auth/otp";
import { getServerConfig } from "@/lib/env";
import {
  commitStore,
  firestoreFindUserByPhone,
  getStore,
  syncFirebaseUserClaims,
} from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { normalizePhone } from "@/lib/utils";
import type { UserRole } from "@/lib/constants";

const demoVerifySchema = z.object({
  phone: z.string().min(10).max(20),
  otp: z.string().regex(/^\d{6}$/, "OTP must be a 6-digit code."),
});

const firebaseVerifySchema = z.object({
  idToken: z.string().min(20),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`otp-verify:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many verification attempts. Please wait a minute." },
      { status: 429 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const cfg = getServerConfig();
  let verifiedPhone = "";
  let firebaseUid: string | null = null;

  if (cfg.appMode === "production" || typeof body.idToken === "string") {
    const parsed = firebaseVerifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Valid Firebase Phone Auth ID token is required." },
        { status: 400 }
      );
    }
    try {
      const verified = await verifyFirebasePhoneIdToken(parsed.data.idToken);
      verifiedPhone = verified.phone;
      firebaseUid = verified.uid;
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? err.message
              : "Firebase Phone Auth token verification failed.",
        },
        { status: 401 }
      );
    }
  } else {
    const parsed = demoVerifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter your mobile number and 6-digit OTP." },
        { status: 400 }
      );
    }
    const result = verifyDemoOtpChallenge(parsed.data.phone, parsed.data.otp);
    if (!result.valid) {
      return NextResponse.json(
        { error: result.reason || "Invalid OTP code." },
        { status: 401 }
      );
    }
    verifiedPhone = result.phone;
  }

  // Production Firestore lookup (when Firebase Admin is configured)
  if (cfg.appMode === "production" && firebaseUid) {
    const fsUser = (await firestoreFindUserByPhone(verifiedPhone)) as
      | {
          id: string;
          email?: string;
          full_name?: string;
          role?: UserRole;
          clinic_id?: string | null;
          clinic_name?: string | null;
          clinic_code?: string | null;
          is_active?: boolean;
        }
      | null;

    if (!fsUser) {
      return NextResponse.json(
        {
          error:
            "Mobile number verified, but no clinic or patient profile is registered with this number yet. Please register your clinic first.",
        },
        { status: 404 }
      );
    }

    if (fsUser.is_active === false) {
      return NextResponse.json(
        { error: "This account has been deactivated." },
        { status: 403 }
      );
    }

    const role = (fsUser.role || "patient") as UserRole;
    await syncFirebaseUserClaims(firebaseUid, {
      role,
      clinicId: fsUser.clinic_id ?? null,
    });

    const session = buildSessionPayload({
      userId: firebaseUid,
      email: fsUser.email || `${verifiedPhone}@phone.local`,
      fullName: fsUser.full_name || verifiedPhone,
      role,
      clinicId: fsUser.clinic_id ?? null,
      clinicName: fsUser.clinic_name ?? null,
      clinicCode: fsUser.clinic_code ?? null,
      isDemo: false,
    });

    const redirectTo =
      role === "super_admin"
        ? "/admin"
        : role === "patient"
        ? "/patient-portal"
        : "/dashboard";

    const response = NextResponse.json({
      user: {
        id: firebaseUid,
        phone: verifiedPhone,
        email: session.email,
        fullName: session.fullName,
        role,
        clinicId: session.clinicId,
        clinicName: session.clinicName,
        clinicCode: session.clinicCode,
        isDemo: false,
      },
      redirectTo,
    });
    attachSessionCookie(response, session);
    return response;
  }

  // Demo Mode lookup
  const db = getStore();
  const user = db.users.find(
    (u) => u.phone && normalizePhone(u.phone) === verifiedPhone
  );
  if (!user) {
    return NextResponse.json(
      { error: "No account is registered with this mobile number." },
      { status: 404 }
    );
  }
  if (!user.is_active) {
    return NextResponse.json(
      { error: "This account has been deactivated." },
      { status: 403 }
    );
  }

  const userRole = db.user_roles.find((r) => r.user_id === user.id);
  if (!userRole) {
    return NextResponse.json(
      { error: "No role is assigned to this account." },
      { status: 403 }
    );
  }

  const clinic = userRole.clinic_id
    ? db.clinics.find((c) => c.id === userRole.clinic_id)
    : null;

  if (
    clinic &&
    (clinic.status === "suspended" || clinic.status === "deactivated") &&
    userRole.role !== "super_admin"
  ) {
    return NextResponse.json(
      { error: `Clinic account is currently ${clinic.status}. Contact support.` },
      { status: 403 }
    );
  }

  user.last_login_at = new Date().toISOString();
  commitStore();

  const session = buildSessionPayload({
    userId: user.id,
    email: user.email,
    fullName: user.full_name,
    role: userRole.role,
    clinicId: clinic?.id ?? null,
    clinicName: clinic?.name ?? null,
    clinicCode: clinic?.clinic_code ?? null,
    isDemo: user.is_demo,
  });

  recordAuditLog({
    actorUserId: user.id,
    actorRole: userRole.role,
    clinicId: clinic?.id ?? null,
    action: "auth.mobile_otp_login",
    entityType: "user",
    entityId: user.id,
    metadata: { provider: "demo_otp" },
    ipAddress: ip,
  });

  const redirectTo =
    userRole.role === "super_admin"
      ? "/admin"
      : userRole.role === "patient"
      ? "/patient-portal"
      : "/dashboard";

  const response = NextResponse.json({
    user: {
      id: user.id,
      phone: verifiedPhone,
      email: user.email,
      fullName: user.full_name,
      role: userRole.role,
      clinicId: clinic?.id ?? null,
      clinicName: clinic?.name ?? null,
      clinicCode: clinic?.clinic_code ?? null,
      isDemo: user.is_demo,
    },
    redirectTo,
  });
  attachSessionCookie(response, session);
  return response;
}
