import { initializeApp, getApps, cert, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getStorage, type Storage } from "firebase-admin/storage";
import { getServerConfig } from "@/lib/env";

let adminApp: App | null = null;

function ensureAdminApp(): App {
  if (adminApp) return adminApp;
  const existing = getApps();
  if (existing.length > 0) {
    adminApp = existing[0];
    return adminApp;
  }

  const cfg = getServerConfig();
  if (!cfg.hasFirebaseAdminConfig) {
    throw new Error(
      "Firebase Admin SDK is not configured. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY."
    );
  }

  adminApp = initializeApp({
    credential: cert({
      projectId: cfg.firebaseProjectId,
      clientEmail: cfg.firebaseClientEmail,
      privateKey: cfg.firebasePrivateKey,
    }),
    storageBucket: cfg.firebaseStorageBucket || undefined,
  });

  return adminApp;
}

export function getFirebaseAdminAuth(): Auth {
  return getAuth(ensureAdminApp());
}

export function getFirebaseAdminDb(): Firestore {
  const { firebaseDatabaseId } = getServerConfig();
  return firebaseDatabaseId && firebaseDatabaseId !== "(default)"
    ? getFirestore(ensureAdminApp(), firebaseDatabaseId)
    : getFirestore(ensureAdminApp());
}

export function getFirebaseAdminStorage(): Storage {
  return getStorage(ensureAdminApp());
}

/**
 * Assigns multi-tenant RBAC custom claims to a Firebase Auth user so Firestore
 * and Storage Security Rules enforce strict clinic isolation.
 */
export async function syncFirebaseUserClaims(
  uid: string,
  claims: { role: string; clinicId: string | null }
): Promise<void> {
  const auth = getFirebaseAdminAuth();
  await auth.setCustomUserClaims(uid, {
    role: claims.role,
    clinicId: claims.clinicId,
  });
}
