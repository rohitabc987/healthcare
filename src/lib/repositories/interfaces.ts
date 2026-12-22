import type {
  AppointmentRecord,
  AuditLogRecord,
  CallbackRequestRecord,
  ClinicPatientRecord,
  ClinicRecord,
  ClinicStaffRecord,
  ClinicSubscriptionRecord,
  ContactInquiryRecord,
  ConversationRecord,
  DoctorAvailabilityRecord,
  DoctorRecord,
  FollowupRecord,
  FollowupReminderRecord,
  LaboratoryRecord,
  LabOrderItemRecord,
  LabOrderRecord,
  LabTestRecord,
  MedicineOrderItemRecord,
  MedicineOrderRecord,
  MessageRecord,
  NotificationRecord,
  PatientConsentRecord,
  PatientPortalTokenRecord,
  PatientRecord,
  PharmacyRecord,
  PrescriptionRecord,
  SubscriptionPlanRecord,
  SupportTicketRecord,
  UserRecord,
  UserRoleRecord,
  WebhookEventRecord,
} from "@/lib/types";

export interface DatabaseState {
  users: UserRecord[];
  user_roles: UserRoleRecord[];
  clinics: ClinicRecord[];
  clinic_staff: ClinicStaffRecord[];
  doctors: DoctorRecord[];
  doctor_availability: DoctorAvailabilityRecord[];
  patients: PatientRecord[];
  clinic_patients: ClinicPatientRecord[];
  patient_consents: PatientConsentRecord[];
  conversations: ConversationRecord[];
  messages: MessageRecord[];
  webhook_events: WebhookEventRecord[];
  appointments: AppointmentRecord[];
  callback_requests: CallbackRequestRecord[];
  patient_portal_tokens: PatientPortalTokenRecord[];
  followups: FollowupRecord[];
  followup_reminders: FollowupReminderRecord[];
  laboratories: LaboratoryRecord[];
  lab_tests: LabTestRecord[];
  lab_orders: LabOrderRecord[];
  lab_order_items: LabOrderItemRecord[];
  pharmacies: PharmacyRecord[];
  prescriptions: PrescriptionRecord[];
  medicine_orders: MedicineOrderRecord[];
  medicine_order_items: MedicineOrderItemRecord[];
  notifications: NotificationRecord[];
  audit_logs: AuditLogRecord[];
  subscription_plans: SubscriptionPlanRecord[];
  clinic_subscriptions: ClinicSubscriptionRecord[];
  support_tickets: SupportTicketRecord[];
  contact_inquiries: ContactInquiryRecord[];
}
