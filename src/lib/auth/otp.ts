import crypto from "crypto";
import { safeEqualString } from "@/lib/auth/crypto";
import { getFirebaseAdminAuth } from "@/lib/firebase/admin";
import { isDemoMode } from "@/lib/env";
import { normalizePhone } from "@/lib/utils";

/**
 * Fixed OTP code accepted ONLY in local DEMO MODE when Firebase Phone Auth
 * credentials are not configured. Never accepted in Production Mode.
 */
export const DEMO_OTP_CODE = "123456";

interface OtpChallenge {
  phone: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
}

const globalForOtp = globalThis as unknown as {
  __demoOtpChallenges?: Map<string, OtpChallenge>;
};

function getChallenges(): Map<string, OtpChallenge> {
  if (!globalForOtp.__demoOtpChallenges) {
    globalForOtp.__demoOtpChallenges = new Map();
  }
  return globalForOtp.__demoOtpChallenges;
}

function hashOtp(phone: string, code: string): string {
  return crypto.createHash("sha256").update(`${phone}:${code}`).digest("hex");
}

export function createDemoOtpChallenge(rawPhone: string): {
  phone: string;
  expiresInSeconds: number;
  demoOtpHint?: string;
} {
  if (!isDemoMode()) {
    throw new Error(
      "Local OTP simulation is disabled in Production Mode. Use Firebase Phone Authentication."
    );
  }
  const phone = normalizePhone(rawPhone);
  const expiresInSeconds = 300;
  getChallenges().set(phone, {
    phone,
    codeHash: hashOtp(phone, DEMO_OTP_CODE),
    expiresAt: Date.now() + expiresInSeconds * 1000,
    attempts: 0,
  });
  return {
    phone,
    expiresInSeconds,
    demoOtpHint: DEMO_OTP_CODE,
  };
}

export function verifyDemoOtpChallenge(
  rawPhone: string,
  otpCode: string
): { valid: boolean; reason?: string; phone: string } {
  if (!isDemoMode()) {
    return {
      valid: false,
      phone: normalizePhone(rawPhone),
      reason: "Demo OTP verification is disabled in Production Mode.",
    };
  }
  const phone = normalizePhone(rawPhone);
  const challenge = getChallenges().get(phone);
  if (!challenge) {
    return { valid: false, phone, reason: "Request an OTP first." };
  }
  if (Date.now() > challenge.expiresAt) {
    getChallenges().delete(phone);
    return { valid: false, phone, reason: "OTP expired. Please request a new OTP." };
  }
  if (challenge.attempts >= 5) {
    getChallenges().delete(phone);
    return { valid: false, phone, reason: "Too many failed attempts. Request a new OTP." };
  }

  challenge.attempts += 1;
  const candidateHash = hashOtp(phone, otpCode.trim());
  if (!safeEqualString(candidateHash, challenge.codeHash)) {
    return { valid: false, phone, reason: "Invalid OTP code." };
  }

  getChallenges().delete(phone);
  return { valid: true, phone };
}

/**
 * Verifies a Firebase Phone Authentication ID token on the server using
 * Firebase Admin SDK and returns the verified E.164 phone digits.
 */
export async function verifyFirebasePhoneIdToken(idToken: string): Promise<{
  uid: string;
  phone: string;
}> {
  const auth = getFirebaseAdminAuth();
  const decoded = await auth.verifyIdToken(idToken, true);
  if (!decoded.phone_number) {
    throw new Error("Firebase token does not contain a verified mobile number.");
  }
  return {
    uid: decoded.uid,
    phone: normalizePhone(decoded.phone_number),
  };
}
