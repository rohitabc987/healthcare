/**
 * Server-only environment configuration and runtime mode resolver.
 * Backend provider: Firebase (Auth Phone OTP + Cloud Firestore + Storage).
 * Never import server secrets inside client components.
 */

export type RuntimeMode = "demo" | "production";
export type OtpProvider = "whatsapp" | "firebase" | "mock";

export interface ServerConfig {
  appMode: RuntimeMode;
  whatsappMode: RuntimeMode;
  otpProvider: OtpProvider;
  whatsappOtpTemplateName: string;
  whatsappOtpTemplateLanguage: string;
  whatsappDateFlowId: string;
  hasFirebaseClientConfig: boolean;
  hasFirebaseAdminConfig: boolean;
  hasFirebaseConfig: boolean;
  hasMetaConfig: boolean;
  firebaseProjectId: string;
  firebaseDatabaseId: string;
  firebaseClientEmail: string;
  firebasePrivateKey: string;
  firebaseStorageBucket: string;
  metaAppId: string;
  metaAppSecret: string;
  metaVerifyToken: string;
  whatsappAccessToken: string;
  whatsappPhoneNumberId: string;
  whatsappBusinessAccountId: string;
  whatsappGraphApiVersion: string;
  sessionSecret: string;
  cronSecret: string;
}

const DEFAULT_DEV_SECRET = "dev-only-insecure-session-secret-replace-in-prod-32chars";

export function getServerConfig(): ServerConfig {
  const firebaseApiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() || "";
  const firebaseAuthDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() || "";
  const publicProjectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || "";
  const firebaseStorageBucket =
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() || "";

  const firebaseProjectId =
    process.env.FIREBASE_PROJECT_ID?.trim() || publicProjectId;
  const firebaseDatabaseId =
    process.env.FIREBASE_DATABASE_ID?.trim() ||
    process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID?.trim() ||
    "default";
  const firebaseClientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim() || "";
  const rawPrivateKey = process.env.FIREBASE_PRIVATE_KEY?.trim() || "";
  const firebasePrivateKey = rawPrivateKey.replace(/\\n/g, "\n");

  const metaAppId = process.env.META_APP_ID?.trim() || "";
  const metaAppSecret = process.env.META_APP_SECRET?.trim() || "";
  const metaVerifyToken = process.env.META_VERIFY_TOKEN?.trim() || "";
  const whatsappAccessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim() || "";
  const whatsappPhoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || "";
  const whatsappBusinessAccountId =
    process.env.WHATSAPP_BUSINESS_ACCOUNT_ID?.trim() || "";
  const whatsappGraphApiVersion =
    process.env.WHATSAPP_API_VERSION?.trim() ||
    process.env.WHATSAPP_GRAPH_API_VERSION?.trim() ||
    "v22.0";

  const hasFirebaseClientConfig = Boolean(
    firebaseApiKey && firebaseAuthDomain && publicProjectId
  );
  const hasFirebaseAdminConfig = Boolean(
    firebaseProjectId && firebaseClientEmail && firebasePrivateKey
  );
  const hasFirebaseConfig = hasFirebaseClientConfig && hasFirebaseAdminConfig;

  const hasMetaConfig = Boolean(
    whatsappAccessToken &&
      whatsappPhoneNumberId &&
      metaVerifyToken &&
      metaAppSecret
  );

  const requestedAppMode = process.env.APP_MODE?.trim().toLowerCase();
  const appMode: RuntimeMode =
    requestedAppMode === "production" && hasFirebaseConfig
      ? "production"
      : requestedAppMode === "demo"
      ? "demo"
      : hasFirebaseConfig
      ? "production"
      : "demo";

  const requestedWaMode = process.env.WHATSAPP_MODE?.trim().toLowerCase();
  const whatsappMode: RuntimeMode =
    (requestedWaMode === "production" || requestedWaMode === "live") && hasMetaConfig
      ? "production"
      : requestedWaMode === "demo" || requestedWaMode === "mock"
      ? "demo"
      : hasMetaConfig
      ? "production"
      : "demo";

  const requestedOtpProvider = process.env.AUTH_OTP_PROVIDER?.trim().toLowerCase();
  const otpProvider: OtpProvider =
    requestedOtpProvider === "firebase"
      ? "firebase"
      : requestedOtpProvider === "mock"
      ? "mock"
      : "whatsapp";
  const whatsappOtpTemplateName =
    process.env.WHATSAPP_OTP_TEMPLATE_NAME?.trim() || "login_otp";
  const whatsappOtpTemplateLanguage =
    process.env.WHATSAPP_OTP_TEMPLATE_LANGUAGE?.trim() || "en";
  const whatsappDateFlowId =
    process.env.WHATSAPP_DATE_FLOW_ID?.trim() || "2583748058818445";

  const sessionSecret = process.env.SESSION_SECRET?.trim() || DEFAULT_DEV_SECRET;
  const cronSecret = process.env.CRON_SECRET?.trim() || "dev-cron-secret";

  return {
    appMode,
    whatsappMode,
    otpProvider,
    whatsappOtpTemplateName,
    whatsappOtpTemplateLanguage,
    whatsappDateFlowId,
    hasFirebaseClientConfig,
    hasFirebaseAdminConfig,
    hasFirebaseConfig,
    hasMetaConfig,
    firebaseProjectId,
    firebaseDatabaseId,
    firebaseClientEmail,
    firebasePrivateKey,
    firebaseStorageBucket,
    metaAppId,
    metaAppSecret,
    metaVerifyToken,
    whatsappAccessToken,
    whatsappPhoneNumberId,
    whatsappBusinessAccountId,
    whatsappGraphApiVersion,
    sessionSecret,
    cronSecret,
  };
}

export function isDemoMode(): boolean {
  return getServerConfig().appMode === "demo";
}

export function isWhatsAppDemoMode(): boolean {
  return getServerConfig().whatsappMode === "demo";
}

export function getEnvReadinessChecklist() {
  const cfg = getServerConfig();
  return [
    { key: "NEXT_PUBLIC_APP_NAME", set: Boolean(process.env.NEXT_PUBLIC_APP_NAME), scope: "public" },
    { key: "NEXT_PUBLIC_APP_URL", set: Boolean(process.env.NEXT_PUBLIC_APP_URL), scope: "public" },
    { key: "NEXT_PUBLIC_WHATSAPP_BUSINESS_NUMBER", set: Boolean(process.env.NEXT_PUBLIC_WHATSAPP_BUSINESS_NUMBER), scope: "public" },
    { key: "NEXT_PUBLIC_FIREBASE_API_KEY", set: Boolean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY), scope: "public" },
    { key: "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", set: Boolean(process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN), scope: "public" },
    { key: "NEXT_PUBLIC_FIREBASE_PROJECT_ID", set: Boolean(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID), scope: "public" },
    { key: "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", set: Boolean(cfg.firebaseStorageBucket), scope: "public" },
    { key: "FIREBASE_PROJECT_ID", set: Boolean(cfg.firebaseProjectId), scope: "server" },
    { key: "FIREBASE_CLIENT_EMAIL", set: Boolean(cfg.firebaseClientEmail), scope: "server" },
    { key: "FIREBASE_PRIVATE_KEY", set: Boolean(cfg.firebasePrivateKey), scope: "server" },
    { key: "META_APP_ID", set: Boolean(cfg.metaAppId), scope: "server" },
    { key: "META_APP_SECRET", set: Boolean(cfg.metaAppSecret), scope: "server" },
    { key: "META_VERIFY_TOKEN", set: Boolean(cfg.metaVerifyToken), scope: "server" },
    { key: "WHATSAPP_ACCESS_TOKEN", set: Boolean(cfg.whatsappAccessToken), scope: "server" },
    { key: "WHATSAPP_PHONE_NUMBER_ID", set: Boolean(cfg.whatsappPhoneNumberId), scope: "server" },
    { key: "WHATSAPP_BUSINESS_ACCOUNT_ID", set: Boolean(cfg.whatsappBusinessAccountId), scope: "server" },
  ];
}
