/**
 * ============================================================================
 * SINGLE SOURCE OF TRUTH FOR PLATFORM BRANDING & DOMAIN CONSTANTS
 * ----------------------------------------------------------------------------
 * Because the final platform name is not yet finalized, NEVER hardcode the
 * brand name anywhere else in the application. Always import from here (or
 * set NEXT_PUBLIC_APP_NAME in your environment variables).
 * ============================================================================
 */

const rawName = process.env.NEXT_PUBLIC_APP_NAME?.trim();
const BRAND_NAME = rawName && rawName.length > 0 ? rawName : "Nivrog";
const BRAND_SLUG = BRAND_NAME.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "health-platform";

export const APP_BRAND = {
  name: BRAND_NAME,
  slug: BRAND_SLUG,
  upperName: BRAND_NAME.toUpperCase(),
  tagline: "Clinic Follow-ups & Appointments on WhatsApp.",
  subheadline:
    "Manage appointments, follow-ups and patient communication through one simple WhatsApp-first platform.",
  positioning:
    `${BRAND_NAME} helps independent clinics manage appointments, send timely follow-up reminders, and stay connected with patients through a simple WhatsApp-first platform.`,
  url: process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000",
  supportEmail:
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() ||
    "support@nivrog.com",
  grievanceEmail:
    process.env.NEXT_PUBLIC_GRIEVANCE_EMAIL?.trim() ||
    "support@nivrog.com",
  supportPhone: "+91 94557 68694",
  whatsappBusinessNumber: (
    process.env.NEXT_PUBLIC_WHATSAPP_BUSINESS_NUMBER?.trim() || "919455768694"
  ).replace(/\D/g, ""),
  primaryCities: ["Kanpur", "Varanasi"] as const,
  country: "India",
  legalEntityName: "Nivrog Healthcare Technology",
  grievanceOfficerName: "Data Protection & Grievance Officer",
  officeAddress: "Azamgarh, Uttar Pradesh, India",
  consentVersion: "1.0-draft",
} as const;

export const INDIA_PILOT_CITIES = [
  "Azamgarh",
  "Kanpur",
  "Varanasi",
  "Lucknow",
  "Prayagraj",
  "Noida",
  "Delhi",
  "Mumbai",
  "Bengaluru",
  "Indore",
] as const;

export const INDIA_PILOT_STATES = [
  "Uttar Pradesh",
  "Bihar",
  "Madhya Pradesh",
  "Maharashtra",
  "Karnataka",
  "Delhi",
] as const;

export const CITY_DEFAULT_STATE: Record<string, string> = {
  Azamgarh: "Uttar Pradesh",
  Kanpur: "Uttar Pradesh",
  Varanasi: "Uttar Pradesh",
  Lucknow: "Uttar Pradesh",
  Prayagraj: "Uttar Pradesh",
  Noida: "Uttar Pradesh",
  "Greater Noida": "Uttar Pradesh",
  Delhi: "Delhi",
  Mumbai: "Maharashtra",
  Bengaluru: "Karnataka",
  Indore: "Madhya Pradesh",
};

export const COMMON_SPECIALIZATIONS = [
  "General Medicine",
  "Pediatrics",
  "Gynecology & Obstetrics",
  "Orthopedics",
  "Dental",
  "Dermatology",
] as const;

export const DEMO_MODE_LABEL = "DEMO MODE";
export const DEMO_BADGE_TEXT = "DEMO";

export type UserRole =
  | "super_admin"
  | "clinic_owner"
  | "doctor"
  | "receptionist"
  | "patient";

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: "Super Admin",
  clinic_owner: "Clinic Owner",
  doctor: "Doctor",
  receptionist: "Receptionist",
  patient: "Patient",
};

export type ClinicStatus = "pending" | "active" | "suspended" | "deactivated";
export type OnboardingState = "pending_confirmation" | "confirmed" | "declined";
export type ConsentChannel = "whatsapp" | "sms" | "email" | "data_processing";
export type ConsentStatus = "granted" | "withdrawn" | "pending";

export type AppointmentType = "consultation" | "follow_up" | "teleconsult" | "procedure";
export type AppointmentStatus =
  | "requested"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "rejected"
  | "no_show";

export type FollowupStatus =
  | "upcoming"
  | "reminder_sent"
  | "patient_responded"
  | "appointment_booked"
  | "completed"
  | "overdue"
  | "cancelled";

export type ReminderStatus =
  | "scheduled"
  | "sent"
  | "skipped_no_consent"
  | "failed"
  | "cancelled";

export type MessageDirection = "inbound" | "outbound";
export type MessageDeliveryStatus =
  | "queued"
  | "sent"
  | "delivered"
  | "read"
  | "failed"
  | "received";

export type LabOrderStatus =
  | "requested"
  | "confirmed"
  | "sample_collection_scheduled"
  | "sample_collected"
  | "processing"
  | "report_ready"
  | "cancelled";

export type MedicineOrderStatus =
  | "requested"
  | "prescription_verification_pending"
  | "accepted"
  | "rejected"
  | "payment_pending"
  | "confirmed"
  | "dispatched"
  | "delivered"
  | "cancelled";

export const APPOINTMENT_STATUS_META: Record<
  AppointmentStatus,
  { label: string; badge: string }
> = {
  requested: { label: "Requested", badge: "bg-amber-50 text-amber-700 border-amber-200" },
  confirmed: { label: "Confirmed", badge: "bg-blue-50 text-blue-700 border-blue-200" },
  completed: { label: "Completed", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  cancelled: { label: "Cancelled", badge: "bg-rose-50 text-rose-700 border-rose-200" },
  rejected: { label: "Rejected", badge: "bg-rose-100 text-rose-800 border-rose-300" },
  no_show: { label: "No-show", badge: "bg-slate-100 text-slate-700 border-slate-200" },
};

export const FOLLOWUP_STATUS_META: Record<
  FollowupStatus,
  { label: string; badge: string }
> = {
  upcoming: { label: "Upcoming", badge: "bg-blue-50 text-blue-700 border-blue-200" },
  reminder_sent: { label: "Reminder Sent", badge: "bg-teal-50 text-teal-700 border-teal-200" },
  patient_responded: { label: "Patient Responded", badge: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  appointment_booked: { label: "Appointment Booked", badge: "bg-sky-50 text-sky-700 border-sky-200" },
  completed: { label: "Completed", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  overdue: { label: "Overdue", badge: "bg-rose-50 text-rose-700 border-rose-200" },
  cancelled: { label: "Cancelled", badge: "bg-slate-100 text-slate-600 border-slate-200" },
};

export const LAB_ORDER_STATUS_META: Record<
  LabOrderStatus,
  { label: string; badge: string }
> = {
  requested: { label: "Requested", badge: "bg-amber-50 text-amber-700 border-amber-200" },
  confirmed: { label: "Confirmed", badge: "bg-blue-50 text-blue-700 border-blue-200" },
  sample_collection_scheduled: { label: "Collection Scheduled", badge: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  sample_collected: { label: "Sample Collected", badge: "bg-teal-50 text-teal-700 border-teal-200" },
  processing: { label: "Processing", badge: "bg-sky-50 text-sky-700 border-sky-200" },
  report_ready: { label: "Report Ready", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  cancelled: { label: "Cancelled", badge: "bg-rose-50 text-rose-700 border-rose-200" },
};

export const MEDICINE_ORDER_STATUS_META: Record<
  MedicineOrderStatus,
  { label: string; badge: string }
> = {
  requested: { label: "Requested", badge: "bg-amber-50 text-amber-700 border-amber-200" },
  prescription_verification_pending: { label: "Rx Verification Pending", badge: "bg-orange-50 text-orange-700 border-orange-200" },
  accepted: { label: "Accepted", badge: "bg-blue-50 text-blue-700 border-blue-200" },
  rejected: { label: "Rejected", badge: "bg-rose-50 text-rose-700 border-rose-200" },
  payment_pending: { label: "Payment Pending", badge: "bg-amber-50 text-amber-800 border-amber-200" },
  confirmed: { label: "Confirmed", badge: "bg-sky-50 text-sky-700 border-sky-200" },
  dispatched: { label: "Dispatched", badge: "bg-teal-50 text-teal-700 border-teal-200" },
  delivered: { label: "Delivered", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  cancelled: { label: "Cancelled", badge: "bg-slate-100 text-slate-600 border-slate-200" },
};

/**
 * Approved Meta WhatsApp Template catalog (draft definitions; must be submitted
 * & approved inside Meta Business Manager before Production use).
 */
export interface WhatsAppTemplateDef {
  name: string;
  label: string;
  category: "UTILITY";
  language: string;
  description: string;
  bodyPreview: string;
  requiredParams: string[];
}

export const WHATSAPP_TEMPLATES: WhatsAppTemplateDef[] = [
  {
    name: "appointment_confirmation",
    label: "Appointment Confirmation",
    category: "UTILITY",
    language: "en",
    description: "Confirms a scheduled appointment (no clinical diagnosis included).",
    bodyPreview:
      `Hello {{1}}, your appointment at {{2}} with {{3}} is confirmed for {{4}} at {{5}}. Reply here if you need to reschedule. - ${APP_BRAND.name}`,
    requiredParams: ["patient_name", "clinic_name", "doctor_name", "date", "time"],
  },
  {
    name: "followup_reminder_v2",
    label: "Follow-up Appointment Reminder",
    category: "UTILITY",
    language: "en",
    description: "Transactional reminder for a scheduled clinic follow-up visit.",
    bodyPreview:
      `Hello *{{1}}*,\n\nThis is a reminder for your scheduled follow-up appointment.\n\n*Clinic:* {{2}}\n*Date:* {{3}}\n\nPlease use the options below to manage your visit.`,
    requiredParams: ["patient_name", "clinic_name", "followup_date"],
  },
  {
    name: "appointment_cancellation",
    label: "Appointment Cancellation",
    category: "UTILITY",
    language: "en",
    description: "Notifies patient of a cancelled appointment.",
    bodyPreview:
      `Hello {{1}}, your appointment at {{2}} scheduled for {{3}} at {{4}} has been cancelled. Reply to this message if you would like to rebook.`,
    requiredParams: ["patient_name", "clinic_name", "date", "time"],
  },
  {
    name: "clinic_association_confirm",
    label: "Clinic Association Confirmation",
    category: "UTILITY",
    language: "en",
    description: "Asks patient to confirm clinic connection after QR scan with a 1-tap Confirm button.",
    bodyPreview:
      `Please confirm connecting your WhatsApp number with:\n\n*Clinic:* {{1}}\n*City:* {{2}}\n\nTap *Confirm* below to receive appointment and follow-up updates.`,
    requiredParams: ["clinic_name", "city"],
  },
  {
    name: "teleconsultation_link",
    label: "Teleconsultation Call Link",
    category: "UTILITY",
    language: "en",
    description: "Sends a live video consultation join link for an appointment or follow-up (no clinical details included).",
    bodyPreview:
      `Hello {{1}}, your teleconsultation follow-up with {{2}} at {{3}} is scheduled for {{4}} at {{5}}. Join the live call using this link: {{6}} - ${APP_BRAND.name}`,
    requiredParams: [
      "patient_name",
      "doctor_name",
      "clinic_name",
      "date",
      "time",
      "call_link",
    ],
  },
];

export function buildClinicPrefillText(clinicCode: string): string {
  return `Hi, I want to connect with my clinic on ${APP_BRAND.name}. (Ref: ${clinicCode.toUpperCase()})`;
}

export function buildWhatsAppQrUrl(clinicCode: string): string {
  const prefill = buildClinicPrefillText(clinicCode);
  const encoded = encodeURIComponent(prefill);
  return `https://wa.me/${APP_BRAND.whatsappBusinessNumber}?text=${encoded}`;
}

/**
 * PILOT LAUNCH FEATURE FLAGS
 * ----------------------------------------------------------------------------
 * Keep the initial pilot focused strictly on what clinics need today.
 * Flip any flag to `true` later without rewriting or deleting any code.
 */
export const PILOT_FEATURES = {
  /** Clinics enquire for a demo and are onboarded by Super Admin only. */
  selfServeClinicSignup: false,
  /** Live real-time WhatsApp chat inbox (paused during pilot to minimize backend/realtime cost). */
  whatsappInbox: false,
  /** Diagnostic labs & pharmacy ordering (enable after pilot). */
  marketplaceModules: false,
  /** Optional patient web portal (enable after pilot). */
  patientPortal: false,
  /** Standalone analytics tab (Overview already displays core metrics & charts). */
  extraAnalyticsTab: false,
  /** Online teleconsultation booking via WhatsApp (pilot focuses on physical clinic visits only). */
  onlineConsultations: false,
} as const;

export const PUBLIC_NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/for-clinics", label: "For Clinics" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/contact", label: "Contact" },
] as const;

export const LEGAL_LINKS = [
  { href: "/legal/privacy-policy", label: "Privacy Policy" },
  { href: "/legal/terms", label: "Terms & Conditions" },
  { href: "/legal/consent-policy", label: "Consent Policy" },
  { href: "/legal/data-retention", label: "Data Retention & Deletion" },
  { href: "/legal/grievance", label: "Grievance Redressal" },
] as const;
