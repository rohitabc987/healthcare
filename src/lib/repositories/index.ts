import { getDemoStore, saveDemoStore, resetDemoStore } from "./demo-store";
import {
  firestoreFindUserByPhone,
  firestoreGetDoc,
  firestoreListByClinic,
  firestoreSetDoc,
  getFirebaseAdminAuth,
  getFirebaseAdminDb,
  getFirebaseAdminStorage,
  syncFirebaseUserClaims,
} from "./firebase-adapter";

/**
 * Single repository entrypoint.
 * - Production backend: Firebase (Cloud Firestore + Phone Auth + Storage).
 * - Local Demo fallback: persistent JSON store (`.data/demo-store.json`) when
 *   Firebase environment variables are not yet configured.
 */
export function getStore() {
  return getDemoStore();
}

export function commitStore(): void {
  saveDemoStore();
}

export {
  resetDemoStore,
  firestoreFindUserByPhone,
  firestoreGetDoc,
  firestoreListByClinic,
  firestoreSetDoc,
  getFirebaseAdminAuth,
  getFirebaseAdminDb,
  getFirebaseAdminStorage,
  syncFirebaseUserClaims,
};
