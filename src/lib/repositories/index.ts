import { getDemoStore, saveDemoStore, resetDemoStore } from "./demo-store";
import {
  flushPilotDb,
  hydratePilotDb,
  withFirestoreSync,
} from "./firestore-sync";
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
 *   Call `hydratePilotDb([...])` / `flushPilotDb([...])` in route handlers.
 * - Local Demo fallback: persistent JSON store (`.data/demo-store.json`) when
 *   APP_MODE=demo.
 */
export function getStore() {
  return getDemoStore();
}

export function commitStore(): void {
  saveDemoStore();
}

export {
  resetDemoStore,
  hydratePilotDb,
  flushPilotDb,
  withFirestoreSync,
  firestoreFindUserByPhone,
  firestoreGetDoc,
  firestoreListByClinic,
  firestoreSetDoc,
  getFirebaseAdminAuth,
  getFirebaseAdminDb,
  getFirebaseAdminStorage,
  syncFirebaseUserClaims,
};
