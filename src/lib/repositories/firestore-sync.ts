import { getServerConfig } from "@/lib/env";
import { getFirebaseAdminDb } from "@/lib/firebase/admin";
import {
  invalidateAdminCache,
  invalidateClinicCache,
} from "@/lib/cache/server-cache";
import type { DatabaseState } from "./interfaces";
import { getDemoStore } from "./demo-store";

export type CollectionKey = keyof DatabaseState;

const ALL_COLLECTIONS: CollectionKey[] = [
  "users",
  "user_roles",
  "clinics",
  "clinic_staff",
  "doctors",
  "doctor_availability",
  "patients",
  "clinic_patients",
  "patient_consents",
  "conversations",
  "messages",
  "webhook_events",
  "appointments",
  "callback_requests",
  "patient_portal_tokens",
  "followups",
  "followup_reminders",
  "laboratories",
  "lab_tests",
  "lab_orders",
  "lab_order_items",
  "pharmacies",
  "prescriptions",
  "medicine_orders",
  "medicine_order_items",
  "notifications",
  "audit_logs",
  "subscription_plans",
  "clinic_subscriptions",
  "support_tickets",
  "contact_inquiries",
];

/** Recursively strips `undefined` values because Firestore rejects them. */
function stripUndefined<T>(value: T): T {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(stripUndefined) as unknown as T;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v !== undefined) {
      out[k] = stripUndefined(v);
    }
  }
  return out as T;
}

/**
 * Per-collection JSON hash snapshot taken at hydrate time so flush only writes
 * documents that were actually added, changed, or deleted (minimal Firestore cost!).
 */
const globalForSync = globalThis as unknown as {
  __firestoreSnapshots?: Map<CollectionKey, Map<string, string>>;
};

function getSnapshots(): Map<CollectionKey, Map<string, string>> {
  if (!globalForSync.__firestoreSnapshots) {
    globalForSync.__firestoreSnapshots = new Map();
  }
  return globalForSync.__firestoreSnapshots;
}

/**
 * Loads specified collections from live Cloud Firestore into the active
 * repository state when APP_MODE=production.
 * In DEMO MODE (APP_MODE=demo), this is a zero-cost no-op.
 */
export async function hydratePilotDb(
  collections: CollectionKey[] = ALL_COLLECTIONS
): Promise<void> {
  if (getServerConfig().appMode !== "production") return;

  const fsDb = getFirebaseAdminDb();
  const state = getDemoStore();
  const snapshots = getSnapshots();

  await Promise.all(
    collections.map(async (col) => {
      const snap = await fsDb.collection(col).get();
      const rows = snap.docs.map((doc) => ({
        ...doc.data(),
        id: doc.id,
      }));
      const colSnap = new Map<string, string>();
      for (const row of rows) {
        colSnap.set(String(row.id), JSON.stringify(stripUndefined(row)));
      }
      snapshots.set(col, colSnap);
      (state as unknown as Record<string, unknown[]>)[col] = rows;
    })
  );
}

/**
 * Flushes only added / modified / deleted documents from specified collections
 * back to Cloud Firestore in batched writes (<= 450 ops per batch).
 * In DEMO MODE (APP_MODE=demo), this is a zero-cost no-op.
 */
export async function flushPilotDb(
  collections: CollectionKey[] = ALL_COLLECTIONS
): Promise<number> {
  if (getServerConfig().appMode !== "production") return 0;

  const fsDb = getFirebaseAdminDb();
  const state = getDemoStore();
  const snapshots = getSnapshots();

  let batch = fsDb.batch();
  let opCount = 0;
  let totalWrites = 0;
  const dirtyClinicIds = new Set<string>();
  let touchedGlobal = false;

  const markDirty = (col: CollectionKey, docData: Record<string, unknown> | undefined) => {
    if (
      col === "clinics" ||
      col === "users" ||
      col === "contact_inquiries" ||
      col === "clinic_subscriptions"
    ) {
      touchedGlobal = true;
    }
    const cid = docData?.clinic_id;
    if (typeof cid === "string" && cid) {
      dirtyClinicIds.add(cid);
    } else if (col === "clinics" && typeof docData?.id === "string") {
      dirtyClinicIds.add(docData.id);
    } else if (col === "patients" && Array.isArray(docData?.clinic_ids)) {
      for (const c of docData.clinic_ids) {
        if (typeof c === "string" && c) dirtyClinicIds.add(c);
      }
    }
  };

  async function commitIfFull(force = false) {
    if (opCount === 0) return;
    if (force || opCount >= 450) {
      await batch.commit();
      batch = fsDb.batch();
      opCount = 0;
    }
  }

  for (const col of collections) {
    const prev = snapshots.get(col) || new Map<string, string>();
    const currentRows = (state as unknown as Record<string, Array<{ id: string }>>)[col] || [];
    const next = new Map<string, string>();

    for (const rawRow of currentRows) {
      if (!rawRow?.id) continue;
      const clean = stripUndefined(rawRow);
      const id = String(clean.id);
      const serialized = JSON.stringify(clean);
      next.set(id, serialized);

      if (prev.get(id) !== serialized) {
        batch.set(fsDb.collection(col).doc(id), clean, { merge: false });
        markDirty(col, clean as unknown as Record<string, unknown>);
        opCount += 1;
        totalWrites += 1;
        await commitIfFull(false);
      }
    }

    for (const oldId of prev.keys()) {
      if (!next.has(oldId)) {
        batch.delete(fsDb.collection(col).doc(oldId));
        const prevJson = prev.get(oldId);
        if (prevJson) {
          try {
            markDirty(col, JSON.parse(prevJson) as Record<string, unknown>);
          } catch {
            touchedGlobal = true;
          }
        }
        opCount += 1;
        totalWrites += 1;
        await commitIfFull(false);
      }
    }

    snapshots.set(col, next);
  }

  await commitIfFull(true);

  // Automatically invalidate ONLY the affected clinic/admin caches when writes occurred!
  if (totalWrites > 0) {
    for (const cid of dirtyClinicIds) {
      invalidateClinicCache(cid);
    }
    if (touchedGlobal || dirtyClinicIds.size > 0) {
      invalidateAdminCache();
    }
  }

  return totalWrites;
}

/**
 * Convenience helper for API route handlers:
 * Hydrates required collections from Firestore -> executes handler -> flushes diff!
 */
export async function withFirestoreSync<T>(
  collections: CollectionKey[],
  fn: () => Promise<T> | T,
  writeCollections?: CollectionKey[]
): Promise<T> {
  await hydratePilotDb(collections);
  const result = await fn();
  await flushPilotDb(writeCollections ?? collections);
  return result;
}
