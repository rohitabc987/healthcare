/**
 * One-time helper script to seed your first Super Admin user document into live Cloud Firestore.
 *
 * Usage (from project root):
 *   SUPER_ADMIN_PHONE=9198XXXXXXXX SUPER_ADMIN_NAME="Your Name" npx tsx scripts/seed-firestore-admin.ts
 */
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const envPath = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const idx = t.indexOf("=");
    const key = t.slice(0, idx).trim();
    let val = t.slice(idx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

const rawPhone = (process.env.SUPER_ADMIN_PHONE || "").replace(/\D/g, "");
const phone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
const fullName = process.env.SUPER_ADMIN_NAME?.trim() || "Platform Super Admin";

if (!phone || phone.length < 10) {
  console.error("Error: Set SUPER_ADMIN_PHONE (10 digits or 91XXXXXXXXXX).");
  process.exit(1);
}

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = (process.env.FIREBASE_PRIVATE_KEY || "").replace(/\\n/g, "\n");

if (!projectId || !clientEmail || !privateKey) {
  console.error("Error: Missing FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY in .env.local.");
  process.exit(1);
}

const app = initializeApp({
  credential: cert({ projectId, clientEmail, privateKey }),
});
const databaseId = process.env.FIREBASE_DATABASE_ID?.trim() || "default";
const db =
  databaseId !== "(default)"
    ? getFirestore(app, databaseId)
    : getFirestore(app);

function generateShortId(length = 8): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

function buildUserSearchTokens(userId: string, fullName: string, phone: string): string[] {
  const tokens = new Set<string>();
  const digits = phone.replace(/\D/g, "");
  if (digits) {
    tokens.add(digits);
    if (digits.length === 12 && digits.startsWith("91")) tokens.add(digits.slice(2));
    if (digits.length >= 4) tokens.add(digits.slice(-4));
  }
  if (userId) {
    const uid = userId.toLowerCase();
    tokens.add(uid);
    if (uid.length >= 4) tokens.add(uid.slice(-4));
  }
  const cleaned = fullName.toLowerCase().replace(/^dr\.?\s+/i, "").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  if (cleaned) {
    tokens.add(cleaned);
    for (const w of cleaned.split(" ")) if (w.length >= 2) tokens.add(w);
  }
  return Array.from(tokens);
}

async function run() {
  const existing = await db.collection("users").where("phone", "==", phone).limit(1).get();
  const nowIso = new Date().toISOString();
  const userId = existing.empty ? generateShortId(8) : existing.docs[0].id;

  await db
    .collection("users")
    .doc(userId)
    .set(
      {
        id: userId,
        phone,
        full_name: fullName,
        role: "super_admin",
        search_tokens: buildUserSearchTokens(userId, fullName, phone),
        is_active: true,
        created_at: nowIso,
        updated_at: nowIso,
      },
      { merge: true }
    );

  const roleId = `role_${userId}_super_admin`;
  await db.collection("user_roles").doc(roleId).set(
    {
      id: roleId,
      user_id: userId,
      role: "super_admin",
      clinic_id: null,
      created_at: nowIso,
    },
    { merge: true }
  );

  console.log(`Super Admin ready in Firestore (${projectId}):`);
  console.log(`  userId: ${userId}`);
  console.log(`  phone:  +${phone}`);
  console.log(`  role:   super_admin`);
  process.exit(0);
}

run().catch((err) => {
  console.error("Failed:", err.message);
  process.exit(1);
});
