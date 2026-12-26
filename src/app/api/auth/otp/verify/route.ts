import { NextResponse } from "next/server";
import { z } from "zod";
import { attachSessionCookie, buildSessionPayload } from "@/lib/auth/session";
import {
  verifyDemoOtpChallenge,
  verifyFirebasePhoneIdToken,
} from "@/lib/auth/otp";
import { verifyWhatsAppOtp } from "@/lib/auth/whatsapp-otp";
import { CACHE_TAGS, cachedServerRead } from "@/lib/cache/server-cache";
import { getServerConfig } from "@/lib/env";
import {
  commitStore,
  firestoreFindUserByPhone,
  firestoreGetDoc,
  firestoreSetDoc,
  getFirebaseAdminDb,
  getStore,
  syncFirebaseUserClaims,
} from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { normalizePhone } from "@/lib/utils";
import type { UserRole } from "@/lib/constants";

const otpVerifySchema = z.object({
  phone: z.string().min(10).max(20),
  otp: z.string().regex(/^\d{6}$/, "OTP must be a 6-digit code."),
});

const firebaseVerifySchema = z.object({
  idToken: z.string().min(20),
});

/**
 * Tag-cached user & clinic auth lookups (auto-invalidated inside `flushPilotDb`
 * the instant a user phone/role/is_active or clinic status changes).
 * Note: OTP challenges (`otp_challenges/{phone}`) are NEVER cached.
 */
const getCachedUserByPhone = cachedServerRead(
  async (normalizedPhone: string) => firestoreFindUserByPhone(normalizedPhone),
  ["auth-user-by-phone"],
  (normalizedPhone) => [CACHE_TAGS.userPhone(normalizedPhone)],
  120
);

const getCachedClinicAuthMeta = cachedServerRead(
  async (clinicId: string) =>
    firestoreGetDoc<{
      name?: string;
      clinic_code?: string;
      status?: string;
    }>("clinics", clinicId),
  ["auth-clinic-meta"],
  (clinicId) => [CACHE_TAGS.clinic(clinicId)],
  120
);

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
  let verifyMethod = "whatsapp_otp";
  let prefetchedFsUser: Record<string, unknown> | null = null;
  let didPrefetchFsUser = false;

  if (typeof body.idToken === "string") {
    verifyMethod = "firebase_phone_auth";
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
    const parsed = otpVerifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter your mobile number and 6-digit OTP." },
        { status: 400 }
      );
    }

    if (cfg.otpProvider === "whatsapp") {
      verifyMethod = "whatsapp_otp";
      const normalizedInputPhone = normalizePhone(parsed.data.phone);
      // Run OTP verification and production user lookup in parallel to save a Firestore round-trip.
      // Never leak user existence if OTP verification fails!
      const [result, maybeUser] = await Promise.all([
        verifyWhatsAppOtp(parsed.data.phone, parsed.data.otp),
        cfg.appMode === "production"
          ? getCachedUserByPhone(normalizedInputPhone)
          : Promise.resolve(null),
      ]);
      if (!result.valid) {
        return NextResponse.json(
          { error: result.reason || "Invalid OTP code." },
          { status: 401 }
        );
      }
      verifiedPhone = result.phone;
      if (cfg.appMode === "production") {
        prefetchedFsUser = maybeUser as Record<string, unknown> | null;
        didPrefetchFsUser = true;
      }
    } else {
      verifyMethod = "demo_otp";
      const result = verifyDemoOtpChallenge(parsed.data.phone, parsed.data.otp);
      if (!result.valid) {
        return NextResponse.json(
          { error: result.reason || "Invalid OTP code." },
          { status: 401 }
        );
      }
      verifiedPhone = result.phone;
    }
  }

  // Production Cloud Firestore direct 1-3 read lookup (no full-collection scans!)
  if (cfg.appMode === "production") {
    const fsUser = (
      didPrefetchFsUser
        ? prefetchedFsUser
        : await getCachedUserByPhone(verifiedPhone)
    ) as
      | {
          id: string;
          email?: string | null;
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
            "Mobile number verified, but no clinic or staff profile is registered with this number yet. Please ask your admin to onboard you.",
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

    // Sparse user model: default omitted role -> "patient". Fall back to legacy
    // user_roles collection ONLY if an older account has no inline role field.
    let role: UserRole = fsUser.role ?? "patient";
    let clinicId: string | null = fsUser.clinic_id ?? null;
    if (!fsUser.role) {
      const legacyRoleSnap = await getFirebaseAdminDb()
        .collection("user_roles")
        .where("user_id", "==", fsUser.id)
        .limit(1)
        .get();
      if (!legacyRoleSnap.empty) {
        const lr = legacyRoleSnap.docs[0].data() as {
          role?: UserRole;
          clinic_id?: string | null;
        };
        if (lr.role) role = lr.role;
        if (clinicId === null && lr.clinic_id) clinicId = lr.clinic_id;
      }
    }

    // Fetch clinic status (if scoped) and update last_login_at IN PARALLEL to cut latency.
    let clinicName = fsUser.clinic_name ?? null;
    let clinicCode = fsUser.clinic_code ?? null;
    const nowIso = new Date().toISOString();

    const [clinicDoc] = await Promise.all([
      clinicId
        ? getCachedClinicAuthMeta(clinicId)
        : Promise.resolve(null),
      firestoreSetDoc("users", fsUser.id, {
        last_login_at: nowIso,
        updated_at: nowIso,
      }).catch(() => undefined),
      firebaseUid
        ? syncFirebaseUserClaims(firebaseUid, { role, clinicId }).catch(
            () => undefined
          )
        : Promise.resolve(),
    ]);

    if (
      clinicDoc &&
      (clinicDoc.status === "suspended" || clinicDoc.status === "deactivated") &&
      role !== "super_admin"
    ) {
      return NextResponse.json(
        { error: `Clinic account is currently ${clinicDoc.status}. Contact support.` },
        { status: 403 }
      );
    }
    if (clinicDoc) {
      clinicName = clinicDoc.name ?? clinicName;
      clinicCode = clinicDoc.clinic_code ?? clinicCode;
    }

    const userId = firebaseUid || fsUser.id;
    const session = buildSessionPayload({
      userId,
      email: fsUser.email || "",
      fullName: fsUser.full_name || verifiedPhone,
      role,
      clinicId,
      clinicName,
      clinicCode,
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
        id: userId,
        phone: verifiedPhone,
        email: session.email,
        fullName: session.fullName,
        role,
        clinicId,
        clinicName: session.clinicName,
        clinicCode: session.clinicCode,
        isDemo: false,
      },
      redirectTo,
      verifyMethod,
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
    isDemo: Boolean(user.is_demo),
  });

  recordAuditLog({
    actorUserId: user.id,
    actorRole: userRole.role,
    clinicId: clinic?.id ?? null,
    action: "auth.mobile_otp_login",
    entityType: "user",
    entityId: user.id,
    metadata: { provider: verifyMethod },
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
      isDemo: Boolean(user.is_demo),
    },
    redirectTo,
    verifyMethod,
  });
  attachSessionCookie(response, session);
  return response;
}
