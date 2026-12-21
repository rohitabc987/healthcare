import {
  getFirebaseAdminAuth,
  getFirebaseAdminDb,
  getFirebaseAdminStorage,
  syncFirebaseUserClaims,
} from "@/lib/firebase/admin";

/**
 * Firestore repository helpers (Production Firebase backend).
 * All tenant-scoped collections store `clinic_id` on every document so both
 * server-side queries and Firestore Security Rules enforce strict isolation.
 */
export async function firestoreListByClinic<T>(
  collectionName: string,
  clinicId: string
): Promise<T[]> {
  const db = getFirebaseAdminDb();
  const snap = await db
    .collection(collectionName)
    .where("clinic_id", "==", clinicId)
    .get();
  return snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as T);
}

export async function firestoreGetDoc<T>(
  collectionName: string,
  id: string
): Promise<T | null> {
  const db = getFirebaseAdminDb();
  const doc = await db.collection(collectionName).doc(id).get();
  if (!doc.exists) return null;
  return { id: doc.id, ...doc.data() } as T;
}

export async function firestoreSetDoc<T extends Record<string, unknown>>(
  collectionName: string,
  id: string,
  data: T
): Promise<void> {
  const db = getFirebaseAdminDb();
  await db.collection(collectionName).doc(id).set(data, { merge: true });
}

export async function firestoreFindUserByPhone(normalizedPhone: string) {
  const db = getFirebaseAdminDb();
  const snap = await db
    .collection("users")
    .where("phone", "==", normalizedPhone)
    .limit(1)
    .get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  return { id: doc.id, ...doc.data() };
}

export {
  getFirebaseAdminAuth,
  getFirebaseAdminDb,
  getFirebaseAdminStorage,
  syncFirebaseUserClaims,
};
