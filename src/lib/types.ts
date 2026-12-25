import type {
  AppointmentStatus,
  AppointmentType,
  ClinicStatus,
  ConsentChannel,
  ConsentStatus,
  FollowupStatus,
  LabOrderStatus,
  MedicineOrderStatus,
  MessageDeliveryStatus,
  MessageDirection,
  OnboardingState,
  ReminderStatus,
  UserRole,
} from "./constants";

export interface UserRecord {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  /** Sparse: omitted for regular patients (defaults to "patient" at read time). */
  role?: UserRole;
  /** Sparse: stored only when user belongs to a specific clinic. */
  clinic_id?: string | null;
  /** Sparse: stored only when user maps to a doctor profile. */
  doctor_id?: string | null;
  /** Compact normalized tokens for cheap Admin/staff search. */
  search_tokens?: string[];
  password_hash?: string | null;
  is_active: boolean;
  is_demo?: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserRoleRecord {
  id: string;
  user_id: string;
  role: UserRole;
  clinic_id: string | null;
  created_at: string;
}

export interface ClinicRecord {
  id: string;
  clinic_code: string;
  name: string;
  /** Optional tenant shape: single clinic vs. multi-doctor hospital/polyclinic. */
  organization_type?: "clinic" | "hospital";
  city: string;
  state: string;
  address: string;
  phone: string;
  email: string;
  specialization: string;
  status: ClinicStatus;
  whatsapp_phone_number_id: string | null;
  /** Optional pilot defaults (code defaults to 24h, 15m, false when omitted). */
  reminder_hours_before?: number;
  slot_duration_minutes?: number;
  allow_overlapping_appointments?: boolean;
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
}

export interface ClinicStaffRecord {
  id: string;
  clinic_id: string;
  user_id: string;
  staff_role: "clinic_owner" | "doctor" | "receptionist";
  title: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DoctorRecord {
  id: string;
  clinic_id: string;
  user_id: string | null;
  full_name: string;
  registration_number: string | null;
  specialization: string;
  qualification: string | null;
  consultation_fee_inr: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DoctorAvailabilityRecord {
  id: string;
  clinic_id: string;
  doctor_id: string;
  day_of_week: number; // 0 = Sun .. 6 = Sat
  start_time: string;
  end_time: string;
  slot_duration_minutes: number;
  is_active: boolean;
}

export interface PatientRecord {
  id: string;
  /** Random opaque Health ID (NVG-XXXX-XXXX) — never derived from phone number. */
  health_id?: string;
  abha_id?: string | null;
  user_id: string | null;
  full_name: string;
  phone: string;
  age: number | null;
  date_of_birth: string | null;
  gender: "male" | "female" | "other" | "prefer_not_to_say" | null;
  email: string | null;
  city: string | null;
  /** Internal/Admin/Patient only — ALWAYS stripped from clinic API responses. */
  clinic_ids?: string[];
  search_tokens?: string[];
  clinic_search_tokens?: string[];
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface ClinicPatientRecord {
  id: string;
  clinic_id: string;
  patient_id: string;
  clinic_patient_code: string;
  registered_via: "manual" | "whatsapp_qr" | "portal";
  onboarding_state: OnboardingState;
  last_visit_at: string | null;
  administrative_notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PatientConsentRecord {
  id: string;
  clinic_id: string;
  patient_id: string;
  channel: ConsentChannel;
  status: ConsentStatus;
  consent_version: string;
  source: string;
  granted_at: string | null;
  withdrawn_at: string | null;
  updated_at: string;
}

export interface ConversationBotState {
  step:
    | "idle"
    | "menu"
    | "followup_menu"
    | "online_date"
    | "online_time"
    | "online_mode"
    | "online_reason"
    | "physical_date"
    | "physical_time"
    | "physical_reason"
    | "callback_time";
  draft?: {
    preferredDate?: string;
    preferredTime?: string;
    mode?: "online_audio" | "online_video";
    reason?: string;
  };
}

export interface ConversationRecord {
  id: string;
  clinic_id: string;
  patient_id: string;
  whatsapp_phone: string;
  last_message_preview: string;
  last_message_at: string;
  last_inbound_at: string | null;
  unread_count: number;
  status: "open" | "resolved" | "pending_clinic_confirm";
  internal_notes: string | null;
  bot_state?: ConversationBotState | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface MessageRecord {
  id: string;
  conversation_id: string;
  clinic_id: string;
  patient_id: string;
  wa_message_id: string | null;
  direction: MessageDirection;
  sender_type: "patient" | "staff" | "system" | "demo";
  sender_user_id: string | null;
  recipient_phone_number_id: string | null;
  message_type: "text" | "template" | "interactive" | "image" | "document";
  template_name: string | null;
  body: string;
  delivery_status: MessageDeliveryStatus;
  failure_reason: string | null;
  is_demo: boolean;
  sent_at: string;
  created_at: string;
  updated_at: string;
}

export interface WebhookEventRecord {
  id: string;
  provider: string;
  event_key: string;
  event_type: string;
  signature_valid: boolean;
  payload_redacted: Record<string, unknown>;
  processing_status: "accepted" | "processed" | "duplicate" | "failed";
  error_message: string | null;
  received_at: string;
  processed_at: string | null;
}

export interface AppointmentRecord {
  id: string;
  clinic_id: string;
  patient_id: string;
  doctor_id: string;
  appointment_date: string;
  start_time: string;
  end_time: string;
  appointment_type: AppointmentType;
  consultation_mode?: "physical" | "online_audio" | "online_video";
  status: AppointmentStatus | "rejected";
  reason?: string | null;
  notes: string | null;
  cancellation_reason: string | null;
  created_by: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface CallbackRequestRecord {
  id: string;
  clinic_id: string;
  patient_id: string;
  preferred_time: string;
  status: "pending" | "completed" | "cancelled";
  notes: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface PatientPortalTokenRecord {
  id: string;
  token_hash: string;
  clinic_id: string;
  patient_id: string;
  expires_at: string;
  created_at: string;
}

export interface FollowupRecord {
  id: string;
  clinic_id: string;
  patient_id: string;
  doctor_id: string;
  appointment_id: string | null;
  followup_date: string;
  reason_summary: string;
  clinical_note: string | null; // Restricted from receptionist
  status: FollowupStatus;
  patient_response: string | null;
  booked_appointment_id: string | null;
  created_by: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface FollowupReminderRecord {
  id: string;
  followup_id: string;
  clinic_id: string;
  patient_id: string;
  scheduled_for: string;
  stage?: "one_day_before" | "due_date";
  dedupe_key?: string;
  channel: ConsentChannel;
  template_name: string;
  status: ReminderStatus;
  sent_at: string | null;
  message_id: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface LaboratoryRecord {
  id: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  accreditation: string | null;
  license_number: string;
  service_areas: string[];
  approval_status: "pending" | "approved" | "suspended";
  is_active: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface LabTestRecord {
  id: string;
  laboratory_id: string;
  code: string;
  name: string;
  category: string;
  sample_type: string;
  price_inr: number;
  turnaround_hours: number;
  home_collection_available: boolean;
  requires_authorization: boolean;
  is_active: boolean;
}

export interface LabOrderItemRecord {
  id: string;
  lab_order_id: string;
  lab_test_id: string;
  test_name_snapshot: string;
  price_inr: number;
}

export interface LabOrderRecord {
  id: string;
  clinic_id: string;
  patient_id: string;
  doctor_id: string | null;
  laboratory_id: string;
  collection_type: "home_collection" | "lab_visit";
  preferred_date: string;
  status: LabOrderStatus;
  total_amount_inr: number;
  report_file_path: string | null;
  clinical_authorization_confirmed: boolean;
  notes: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface PharmacyRecord {
  id: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  drug_license_number: string;
  approval_status: "pending" | "approved" | "suspended";
  is_active: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface PrescriptionRecord {
  id: string;
  clinic_id: string;
  patient_id: string;
  doctor_id: string;
  appointment_id: string | null;
  file_path: string | null;
  summary_notes: string | null; // Restricted from receptionist
  verified_by_doctor: boolean;
  issued_at: string;
  is_demo: boolean;
}

export interface MedicineOrderItemRecord {
  id: string;
  medicine_order_id: string;
  medicine_name: string;
  dosage_instruction: string | null;
  quantity: number;
  unit_price_inr: number | null;
}

export interface MedicineOrderRecord {
  id: string;
  clinic_id: string;
  patient_id: string;
  pharmacy_id: string;
  prescription_id: string | null;
  status: MedicineOrderStatus;
  quoted_amount_inr: number | null;
  patient_approved_at: string | null;
  rejection_reason: string | null;
  delivery_address: string | null;
  notes: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface NotificationRecord {
  id: string;
  clinic_id: string | null;
  user_id: string | null;
  title: string;
  body: string;
  category: string;
  is_read: boolean;
  link_url: string | null;
  created_at: string;
}

export interface AuditLogRecord {
  id: string;
  actor_user_id: string | null;
  actor_role: string | null;
  clinic_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export interface SubscriptionPlanRecord {
  id: string;
  code: string;
  name: string;
  monthly_price_inr: number;
  max_doctors: number;
  max_staff: number;
  monthly_wa_quota: number;
  features: string[];
  is_active: boolean;
}

export interface ClinicSubscriptionRecord {
  id: string;
  clinic_id: string;
  plan_id: string;
  status: "trial" | "active" | "past_due" | "cancelled";
  current_period_start: string;
  current_period_end: string;
}

export interface SupportTicketRecord {
  id: string;
  clinic_id: string | null;
  created_by: string | null;
  subject: string;
  message: string;
  priority: "low" | "normal" | "high" | "urgent";
  status: "open" | "in_progress" | "resolved" | "closed";
  created_at: string;
  updated_at: string;
}

export interface ContactInquiryRecord {
  id: string;
  name: string;
  clinic_name: string | null;
  city: string | null;
  phone: string;
  email: string | null;
  message: string;
  status: "new" | "contacted" | "closed";
  created_at: string;
}

export interface SessionPayload {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  clinicId: string | null;
  clinicName: string | null;
  clinicCode: string | null;
  isDemo: boolean;
  exp: number;
}
