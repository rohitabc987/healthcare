import crypto from "crypto";
import { APP_BRAND } from "@/lib/constants";
import { generateId } from "@/lib/auth/crypto";
import { commitStore, getStore } from "@/lib/repositories";
import type { PatientPortalTokenRecord } from "@/lib/types";

function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

/**
 * Creates a cryptographically random, non-predictable, expiring patient portal link.
 * Only the SHA-256 hash is stored; the raw token is sent strictly to the patient over WhatsApp.
 */
export function createPatientPortalLink(params: {
  clinicId: string;
  patientId: string;
  ttlHours?: number;
}): { token: string; url: string; expiresAt: string } {
  const db = getStore();
  if (!Array.isArray(db.patient_portal_tokens)) {
    db.patient_portal_tokens = [];
  }

  const rawToken = crypto.randomBytes(24).toString("base64url");
  const expiresAt = new Date(
    Date.now() + (params.ttlHours ?? 24) * 3600 * 1000
  ).toISOString();

  const record: PatientPortalTokenRecord = {
    id: generateId(),
    token_hash: hashToken(rawToken),
    clinic_id: params.clinicId,
    patient_id: params.patientId,
    expires_at: expiresAt,
    created_at: new Date().toISOString(),
  };

  db.patient_portal_tokens.unshift(record);
  commitStore();

  return {
    token: rawToken,
    url: `${APP_BRAND.url}/patient-portal?token=${encodeURIComponent(rawToken)}`,
    expiresAt,
  };
}

/**
 * Validates an opaque patient portal token (existence + expiry).
 * Never exposes patient data on invalid or expired tokens.
 */
export function verifyPatientPortalToken(rawToken: string | null | undefined): {
  valid: boolean;
  clinicId?: string;
  patientId?: string;
  reason?: string;
} {
  if (!rawToken || rawToken.length < 16) {
    return { valid: false, reason: "Invalid or missing portal link token." };
  }

  const db = getStore();
  const tokens = Array.isArray(db.patient_portal_tokens)
    ? db.patient_portal_tokens
    : [];
  const hashed = hashToken(rawToken);
  const record = tokens.find((t) => t.token_hash === hashed);

  if (!record) {
    return { valid: false, reason: "Portal link not recognized." };
  }

  if (Date.now() > new Date(record.expires_at).getTime()) {
    return {
      valid: false,
      reason: "This portal link has expired. Reply 4 (My Health Records) on WhatsApp for a fresh link.",
    };
  }

  return {
    valid: true,
    clinicId: record.clinic_id,
    patientId: record.patient_id,
  };
}
