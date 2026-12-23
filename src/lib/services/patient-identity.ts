import crypto from "crypto";

// Unambiguous Base32-like alphabet (no 0/O/1/I confusion when printed on slips)
const HEALTH_ID_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomChunk(len: number): string {
  const bytes = crypto.randomBytes(len);
  let out = "";
  for (let i = 0; i < len; i++) {
    out += HEALTH_ID_ALPHABET[bytes[i] % HEALTH_ID_ALPHABET.length];
  }
  return out;
}

/**
 * Generates an opaque, random Health ID per individual person (NOT derived from
 * phone number, so family members sharing one WhatsApp number stay strictly
 * separate and phone numbers are never leaked on printed slips or URLs).
 * Format: NVG-XXXX-XXXX
 */
export function generateHealthId(): string {
  return `NVG-${randomChunk(4)}-${randomChunk(4)}`;
}

function normalizeNameWords(rawName: string): {
  full: string;
  words: string[];
} {
  const cleaned = (rawName || "")
    .toLowerCase()
    .replace(/^dr\.?\s+/i, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = cleaned ? cleaned.split(" ").filter((w) => w.length >= 2) : [];
  return { full: cleaned, words };
}

function addPhoneTokens(tokens: Set<string>, rawPhone?: string | null) {
  const digits = (rawPhone || "").replace(/\D/g, "");
  if (!digits) return;
  tokens.add(digits);
  if (digits.length === 12 && digits.startsWith("91")) {
    tokens.add(digits.slice(2));
  }
  if (digits.length >= 4) {
    tokens.add(digits.slice(-4));
  }
}

function addIdTokens(tokens: Set<string>, rawId?: string | null) {
  const clean = (rawId || "").trim().toLowerCase();
  if (!clean) return;
  tokens.add(clean);
  const compact = clean.replace(/[^a-z0-9]/g, "");
  if (compact.length >= 4) {
    tokens.add(compact.slice(-4));
  }
}

/**
 * Builds compact, normalized exact search tokens (~6-9 tokens per patient — no
 * noisy 2-letter prefix bloat) for cheap Firestore `array-contains` queries:
 * - full phone, 10-digit phone, last 4 digits
 * - Health ID (lowercase)
 * - clinic patient code (lowercase)
 * - normalized full name, first name, middle/last name(s)
 */
export function buildPatientSearchTokens(input: {
  fullName: string;
  phone: string;
  healthId?: string | null;
  clinicPatientCode?: string | null;
}): string[] {
  const tokens = new Set<string>();

  addPhoneTokens(tokens, input.phone);

  if (input.healthId?.trim()) {
    addIdTokens(tokens, input.healthId);
  }
  if (input.clinicPatientCode?.trim()) {
    addIdTokens(tokens, input.clinicPatientCode);
  }

  const { full, words } = normalizeNameWords(input.fullName);
  if (full) tokens.add(full);
  for (const w of words) tokens.add(w);

  return Array.from(tokens);
}

/**
 * Builds compact, normalized exact search tokens (~6-8 tokens per user) for
 * fast Super Admin & clinic staff lookup:
 * - full phone, 10-digit phone, last 4 digits
 * - 8-char user ID (lowercase)
 * - normalized full name (strips leading "Dr."), first name, last name(s)
 * - real email (only if provided)
 */
export function buildUserSearchTokens(input: {
  userId: string;
  fullName: string;
  phone?: string | null;
  email?: string | null;
}): string[] {
  const tokens = new Set<string>();

  addPhoneTokens(tokens, input.phone);

  if (input.userId?.trim()) {
    addIdTokens(tokens, input.userId);
  }

  const { full, words } = normalizeNameWords(input.fullName);
  if (full) tokens.add(full);
  for (const w of words) tokens.add(w);

  const email = (input.email || "").trim().toLowerCase();
  if (email && !email.endsWith("@phone.local")) {
    tokens.add(email);
  }

  return Array.from(tokens);
}

/**
 * Prefixes tokens with `${clinicId}:` so a single Firestore `array-contains`
 * query filters BOTH clinic ownership AND search term without duplicating
 * patient documents across clinics.
 */
export function buildClinicSearchTokens(
  clinicId: string,
  tokens: string[]
): string[] {
  return tokens.map((t) => `${clinicId}:${t}`);
}

/**
 * Removes cross-clinic & internal index fields before returning patient JSON to
 * any clinic API, guaranteeing Clinic A can never see Clinic B's association.
 */
export function sanitizePatientForClinic<T extends Record<string, unknown>>(
  patient: T
): Omit<T, "clinic_ids" | "search_tokens" | "clinic_search_tokens"> {
  const {
    clinic_ids: _clinicIds,
    search_tokens: _searchTokens,
    clinic_search_tokens: _clinicSearchTokens,
    ...safe
  } = patient;
  void _clinicIds;
  void _searchTokens;
  void _clinicSearchTokens;
  return safe;
}
