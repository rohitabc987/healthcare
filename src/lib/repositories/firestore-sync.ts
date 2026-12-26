import { getServerConfig } from "@/lib/env";
import { getFirebaseAdminDb } from "@/lib/firebase/admin";
import {
  invalidateAdminCache,
  invalidateClinicCache,
  invalidateUserPhoneCache,
} from "@/lib/cache/server-cache";
import {
  applyCounterDeltasToBatch,
  createCounterAccumulator,
  recordCounterDiff,
} from "./counters";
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

/**
 * Recursively strips `undefined` (Firestore rejects them) and omits `is_demo`
 * when serializing to production Cloud Firestore so live docs stay clean.
 */
function stripUndefined<T>(value: T, omitDemoFlag = false): T {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item, omitDemoFlag)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v === undefined) continue;
    if (omitDemoFlag && k === "is_demo") continue;
    out[k] = stripUndefined(v, omitDemoFlag);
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
        colSnap.set(String(row.id), JSON.stringify(stripUndefined(row, true)));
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
  const dirtyUserPhones = new Set<string>();
  let touchedGlobal = false;
  const counterDeltas = createCounterAccumulator();

  const markDirty = (col: CollectionKey, docData: Record<string, unknown> | undefined) => {
    if (
      col === "clinics" ||
      col === "users" ||
      col === "contact_inquiries" ||
      col === "clinic_subscriptions"
    ) {
      touchedGlobal = true;
    }
    if (col === "users" && typeof docData?.phone === "string" && docData.phone) {
      dirtyUserPhones.add(docData.phone);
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
      const clean = stripUndefined(rawRow, true);
      const id = String(clean.id);
      const serialized = JSON.stringify(clean);
      next.set(id, serialized);

      if (prev.get(id) !== serialized) {
        let prevDoc: Record<string, unknown> | null = null;
        const prevJson = prev.get(id);
        if (prevJson) {
          try {
            prevDoc = JSON.parse(prevJson) as Record<string, unknown>;
          } catch {
            prevDoc = null;
          }
        }
        recordCounterDiff(
          counterDeltas,
          col,
          prevDoc,
          clean as unknown as Record<string, unknown>
        );
        batch.set(fsDb.collection(col).doc(id), clean, { merge: false });
        if (prevDoc) markDirty(col, prevDoc);
        markDirty(col, clean as unknown as Record<string, unknown>);
        opCount += 1;
        totalWrites += 1;
        await commitIfFull(false);
      }
    }

    for (const oldId of prev.keys()) {
      if (!next.has(oldId)) {
        let prevDoc: Record<string, unknown> | null = null;
        const prevJson = prev.get(oldId);
        if (prevJson) {
          try {
            prevDoc = JSON.parse(prevJson) as Record<string, unknown>;
          } catch {
            touchedGlobal = true;
          }
        }
        recordCounterDiff(counterDeltas, col, prevDoc, null);
        batch.delete(fsDb.collection(col).doc(oldId));
        if (prevDoc) markDirty(col, prevDoc);
        opCount += 1;
        totalWrites += 1;
        await commitIfFull(false);
      }
    }

    snapshots.set(col, next);
  }

  const counterOps = applyCounterDeltasToBatch(fsDb, batch, counterDeltas);
  opCount += counterOps;
  await commitIfFull(true);

  // Automatically invalidate ONLY the affected clinic/admin caches when writes occurred!
  if (totalWrites > 0) {
    for (const cid of dirtyClinicIds) {
      invalidateClinicCache(cid);
    }
    for (const ph of dirtyUserPhones) {
      invalidateUserPhoneCache(ph);
    }
    if (touchedGlobal || dirtyClinicIds.size > 0) {
      invalidateAdminCache();
    }
  }

  return totalWrites;
}

/**
 * Replaces a single collection's in-memory slice AND snapshot with an exact
 * targeted subset fetched via indexed Firestore queries.
 * Because `flushPilotDb()` only deletes IDs present in the snapshot, unloaded
 * documents in Firestore are NEVER modified or deleted.
 */
export function setScopedCollection(
  col: CollectionKey,
  rows: Array<Record<string, unknown>>
): void {
  if (getServerConfig().appMode !== "production") return;
  const state = getDemoStore();
  const snapshots = getSnapshots();
  const colSnap = new Map<string, string>();
  const deduped = new Map<string, Record<string, unknown>>();

  for (const row of rows) {
    const id = row?.id ? String(row.id) : "";
    if (!id) continue;
    const clean = stripUndefined({ ...row, id }, true);
    deduped.set(id, clean);
    colSnap.set(id, JSON.stringify(clean));
  }

  snapshots.set(col, colSnap);
  (state as unknown as Record<string, unknown[]>)[col] = Array.from(deduped.values());
}

/**
 * Splits an array into chunks of <= 30 items (Firestore `in` query limit).
 */
export function chunkForInQuery<T>(items: T[], size = 30): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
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
