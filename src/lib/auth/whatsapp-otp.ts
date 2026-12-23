import crypto from "crypto";
import { safeEqualString } from "@/lib/auth/crypto";
import { getServerConfig } from "@/lib/env";
import { getFirebaseAdminDb } from "@/lib/firebase/admin";
import { normalizePhone } from "@/lib/utils";
import { sendWhatsAppMessageViaAdapter } from "@/lib/whatsapp/adapter";
import { DEMO_OTP_CODE } from "./otp";

interface StoredOtpChallenge {
  phone: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  provider: "whatsapp_live" | "whatsapp_mock";
  createdAt: string;
}

const globalForWaOtp = globalThis as unknown as {
  __waOtpChallenges?: Map<string, StoredOtpChallenge>;
};

function getMemChallenges(): Map<string, StoredOtpChallenge> {
  if (!globalForWaOtp.__waOtpChallenges) {
    globalForWaOtp.__waOtpChallenges = new Map();
  }
  return globalForWaOtp.__waOtpChallenges;
}

function hashOtp(phone: string, code: string): string {
  return crypto.createHash("sha256").update(`${phone}:${code}`).digest("hex");
}

function useFirestoreOtp(): boolean {
  const cfg = getServerConfig();
  return cfg.appMode === "production" && cfg.hasFirebaseAdminConfig;
}

/**
 * Generates a secure 6-digit OTP, stores ONLY its SHA-256 hash (Firestore in
 * production, memory in demo mode), and sends it via official Meta WhatsApp Cloud API.
 */
export async function issueWhatsAppOtp(rawPhone: string): Promise<{
  sent: boolean;
  phone: string;
  mode: "live" | "mock";
  expiresInSeconds: number;
  demoOtpHint?: string;
  error?: string;
}> {
  const cfg = getServerConfig();
  const phone = normalizePhone(rawPhone);
  const isMock = cfg.whatsappMode === "demo" || cfg.otpProvider === "mock";
  const otpCode = isMock
    ? DEMO_OTP_CODE
    : String(crypto.randomInt(100000, 1000000));

  const expiresInSeconds = 300;
  const challenge: StoredOtpChallenge = {
    phone,
    codeHash: hashOtp(phone, otpCode),
    expiresAt: Date.now() + expiresInSeconds * 1000,
    attempts: 0,
    provider: isMock ? "whatsapp_mock" : "whatsapp_live",
    createdAt: new Date().toISOString(),
  };

  if (useFirestoreOtp()) {
    await getFirebaseAdminDb()
      .collection("otp_challenges")
      .doc(phone)
      .set(challenge);
  } else {
    getMemChallenges().set(phone, challenge);
  }

  // Send OTP via official Meta WhatsApp Cloud API Authentication template
  const sendRes = await sendWhatsAppMessageViaAdapter({
    toPhone: phone,
    messageType: "template",
    templateName: cfg.whatsappOtpTemplateName,
    templateLanguage: cfg.whatsappOtpTemplateLanguage,
    templateParams: [otpCode],
    isAuthenticationTemplate: true,
    body: `Your verification code is ${otpCode}. It expires in 5 minutes. Do not share this code with anyone.`,
    forceDemo: isMock,
  });

  if (!sendRes.success) {
    return {
      sent: false,
      phone,
      mode: isMock ? "mock" : "live",
      expiresInSeconds,
      error: sendRes.error || "Failed to send WhatsApp OTP.",
    };
  }

  return {
    sent: true,
    phone,
    mode: isMock ? "mock" : "live",
    expiresInSeconds,
    // Never leak live OTP codes in HTTP responses!
    demoOtpHint: isMock ? DEMO_OTP_CODE : undefined,
  };
}

/**
 * Verifies a 6-digit WhatsApp OTP using constant-time hash comparison.
 * Enforces expiry (5 min), max 5 attempts, and single-use deletion.
 */
export async function verifyWhatsAppOtp(
  rawPhone: string,
  otpCode: string
): Promise<{ valid: boolean; phone: string; reason?: string }> {
  const phone = normalizePhone(rawPhone);
  const cleanCode = otpCode.trim();

  if (!/^\d{6}$/.test(cleanCode)) {
    return { valid: false, phone, reason: "OTP must be a 6-digit code." };
  }

  let challenge: StoredOtpChallenge | undefined;
  const fsMode = useFirestoreOtp();

  if (fsMode) {
    const snap = await getFirebaseAdminDb()
      .collection("otp_challenges")
      .doc(phone)
      .get();
    if (snap.exists) {
      challenge = snap.data() as StoredOtpChallenge;
    }
  } else {
    challenge = getMemChallenges().get(phone);
  }

  if (!challenge) {
    return { valid: false, phone, reason: "Please request a WhatsApp OTP first." };
  }

  if (Date.now() > challenge.expiresAt) {
    if (fsMode) {
      await getFirebaseAdminDb().collection("otp_challenges").doc(phone).delete();
    } else {
      getMemChallenges().delete(phone);
    }
    return { valid: false, phone, reason: "OTP expired. Please request a new OTP." };
  }

  if (challenge.attempts >= 5) {
    if (fsMode) {
      await getFirebaseAdminDb().collection("otp_challenges").doc(phone).delete();
    } else {
      getMemChallenges().delete(phone);
    }
    return { valid: false, phone, reason: "Too many failed attempts. Request a new OTP." };
  }

  const candidateHash = hashOtp(phone, cleanCode);
  if (!safeEqualString(candidateHash, challenge.codeHash)) {
    const nextAttempts = challenge.attempts + 1;
    if (fsMode) {
      await getFirebaseAdminDb()
        .collection("otp_challenges")
        .doc(phone)
        .update({ attempts: nextAttempts });
    } else {
      challenge.attempts = nextAttempts;
    }
    return { valid: false, phone, reason: "Invalid OTP code." };
  }

  // Single-use: delete challenge immediately upon successful verification
  if (fsMode) {
    await getFirebaseAdminDb().collection("otp_challenges").doc(phone).delete();
  } else {
    getMemChallenges().delete(phone);
  }

  return { valid: true, phone };
}
