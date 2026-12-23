import { APP_BRAND } from "@/lib/constants";
import { hashPassword } from "@/lib/auth/crypto";
import { addDaysIsoDate, todayIsoDate } from "@/lib/utils";
import type { DatabaseState } from "./interfaces";

/**
 * Demo-mode mobile number directory (ONLY used when APP_MODE=demo).
 * All login happens by mobile number + OTP (Demo OTP: 123456).
 * Production deployments authenticate via Firebase Phone Auth SMS OTP.
 */
export const DEMO_ACCOUNTS = [
  {
    role: "Super Admin",
    phone: "919999900001",
    displayPhone: "+91 99999 00001",
    label: "Platform Administration",
  },
  {
    role: "Clinic Owner",
    phone: "919839001101",
    displayPhone: "+91 98390 01101",
    label: "Aastha Care Clinic, Kanpur",
  },
  {
    role: "Doctor",
    phone: "919839001102",
    displayPhone: "+91 98390 01102",
    label: "Dr. Neha Shukla",
  },
  {
    role: "Receptionist",
    phone: "919839001103",
    displayPhone: "+91 98390 01103",
    label: "Front Desk (Restricted Clinical View)",
  },
  {
    role: "Clinic Owner",
    phone: "919415002202",
    displayPhone: "+91 94150 02202",
    label: "Kashi Wellness Polyclinic, Varanasi",
  },
  {
    role: "Patient",
    phone: "919839112233",
    displayPhone: "+91 98391 12233",
    label: "Rahul Sharma (Optional Portal)",
  },
] as const;

export function createSeedData(): DatabaseState {
  const today = todayIsoDate();
  const nowIso = new Date().toISOString();
  const twoHoursAgo = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
  const oneDayAgo = new Date(Date.now() - 26 * 3600 * 1000).toISOString();
  const thirtyDaysLater = new Date(Date.now() + 30 * 86400 * 1000).toISOString();

  const clinicAId = "20000000-0000-0000-0000-000000000001";
  const clinicBId = "20000000-0000-0000-0000-000000000002";

  const adminUserId = "00000000-0000-0000-0000-000000000001";
  const ownerAId = "00000000-0000-0000-0000-000000000002";
  const docAUserId = "00000000-0000-0000-0000-000000000003";
  const deskAUserId = "00000000-0000-0000-0000-000000000004";
  const ownerBId = "00000000-0000-0000-0000-000000000005";
  const patientUserId = "00000000-0000-0000-0000-000000000006";

  const docA1Id = "50000000-0000-0000-0000-000000000001";
  const docA2Id = "50000000-0000-0000-0000-000000000002";
  const docB1Id = "50000000-0000-0000-0000-000000000003";

  const p1Id = "60000000-0000-0000-0000-000000000001";
  const p2Id = "60000000-0000-0000-0000-000000000002";
  const p3Id = "60000000-0000-0000-0000-000000000003";
  const p4Id = "60000000-0000-0000-0000-000000000004";
  const p5Id = "60000000-0000-0000-0000-000000000005";

  const conv1Id = "70000000-0000-0000-0000-000000000001";
  const conv2Id = "70000000-0000-0000-0000-000000000002";
  const conv3Id = "70000000-0000-0000-0000-000000000003";
  const convB1Id = "70000000-0000-0000-0000-000000000004";

  const lab1Id = "30000000-0000-0000-0000-000000000001";
  const lab2Id = "30000000-0000-0000-0000-000000000002";

  const testCbcId = "31000000-0000-0000-0000-000000000001";
  const testHba1cId = "31000000-0000-0000-0000-000000000002";
  const testLipidId = "31000000-0000-0000-0000-000000000003";
  const testTshId = "31000000-0000-0000-0000-000000000004";
  const testLftId = "31000000-0000-0000-0000-000000000005";

  const pharm1Id = "40000000-0000-0000-0000-000000000001";
  const pharm2Id = "40000000-0000-0000-0000-000000000002";

  const appt1Id = "80000000-0000-0000-0000-000000000001";
  const appt2Id = "80000000-0000-0000-0000-000000000002";
  const appt3Id = "80000000-0000-0000-0000-000000000003";
  const appt4Id = "80000000-0000-0000-0000-000000000004";
  const apptB1Id = "80000000-0000-0000-0000-000000000005";

  const fu1Id = "85000000-0000-0000-0000-000000000001";
  const fu2Id = "85000000-0000-0000-0000-000000000002";
  const fu3Id = "85000000-0000-0000-0000-000000000003";

  const rx1Id = "88000000-0000-0000-0000-000000000001";
  const labOrd1Id = "89000000-0000-0000-0000-000000000001";
  const medOrd1Id = "89500000-0000-0000-0000-000000000001";

  const planStarterId = "10000000-0000-0000-0000-000000000001";
  const planGrowthId = "10000000-0000-0000-0000-000000000002";
  const planNetworkId = "10000000-0000-0000-0000-000000000003";

  return {
    users: [
      {
        id: adminUserId,
        email: "admin@demo.local",
        full_name: `${APP_BRAND.name} Super Admin`,
        phone: "919999900001",
        password_hash: hashPassword("DemoAdmin@2026!"),
        is_active: true,
        is_demo: true,
        last_login_at: nowIso,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: ownerAId,
        email: "owner@aastha-kanpur.demo",
        full_name: "Dr. Arvind Verma (Owner)",
        phone: "919839001101",
        password_hash: hashPassword("DemoClinic@2026!"),
        is_active: true,
        is_demo: true,
        last_login_at: nowIso,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: docAUserId,
        email: "doctor@aastha-kanpur.demo",
        full_name: "Dr. Neha Shukla",
        phone: "919839001102",
        password_hash: hashPassword("DemoDoctor@2026!"),
        is_active: true,
        is_demo: true,
        last_login_at: null,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: deskAUserId,
        email: "desk@aastha-kanpur.demo",
        full_name: "Pooja Tiwari",
        phone: "919839001103",
        password_hash: hashPassword("DemoDesk@2026!"),
        is_active: true,
        is_demo: true,
        last_login_at: null,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: ownerBId,
        email: "owner@kashi-varanasi.demo",
        full_name: "Dr. Rajesh Mishra (Owner)",
        phone: "919415002202",
        password_hash: hashPassword("DemoKashi@2026!"),
        is_active: true,
        is_demo: true,
        last_login_at: null,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: patientUserId,
        email: "rahul@patient.demo",
        full_name: "Rahul Sharma",
        phone: "919839112233",
        password_hash: hashPassword("DemoPatient@2026!"),
        is_active: true,
        is_demo: true,
        last_login_at: null,
        created_at: nowIso,
        updated_at: nowIso,
      },
    ],
    user_roles: [
      { id: "ur-1", user_id: adminUserId, role: "super_admin", clinic_id: null, created_at: nowIso },
      { id: "ur-2", user_id: ownerAId, role: "clinic_owner", clinic_id: clinicAId, created_at: nowIso },
      { id: "ur-3", user_id: docAUserId, role: "doctor", clinic_id: clinicAId, created_at: nowIso },
      { id: "ur-4", user_id: deskAUserId, role: "receptionist", clinic_id: clinicAId, created_at: nowIso },
      { id: "ur-5", user_id: ownerBId, role: "clinic_owner", clinic_id: clinicBId, created_at: nowIso },
      { id: "ur-6", user_id: patientUserId, role: "patient", clinic_id: clinicAId, created_at: nowIso },
    ],
    clinics: [
      {
        id: clinicAId,
        clinic_code: "KNP_AASTHA_101",
        name: "Aastha Care Clinic (Demo)",
        city: "Kanpur",
        state: "Uttar Pradesh",
        address: "14/28 Civil Lines, Near Green Park, Kanpur 208001",
        phone: "919839001101",
        email: "desk@aastha-kanpur.demo",
        specialization: "General Medicine & Diabetes",
        status: "active",
        whatsapp_phone_number_id: null,
        reminder_hours_before: 24,
        slot_duration_minutes: 15,
        allow_overlapping_appointments: false,
        is_demo: true,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: clinicBId,
        clinic_code: "VNS_KASHI_202",
        name: "Kashi Wellness Polyclinic (Demo)",
        city: "Varanasi",
        state: "Uttar Pradesh",
        address: "B-21 Sigra Road, Varanasi 221010",
        phone: "919415002202",
        email: "desk@kashi-varanasi.demo",
        specialization: "Family Medicine & Pediatrics",
        status: "active",
        whatsapp_phone_number_id: null,
        reminder_hours_before: 24,
        slot_duration_minutes: 20,
        allow_overlapping_appointments: false,
        is_demo: true,
        created_at: nowIso,
        updated_at: nowIso,
      },
    ],
    clinic_staff: [
      { id: "cs-1", clinic_id: clinicAId, user_id: ownerAId, staff_role: "clinic_owner", title: "Managing Director & Physician", is_active: true, created_at: nowIso, updated_at: nowIso },
      { id: "cs-2", clinic_id: clinicAId, user_id: docAUserId, staff_role: "doctor", title: "Consultant Physician", is_active: true, created_at: nowIso, updated_at: nowIso },
      { id: "cs-3", clinic_id: clinicAId, user_id: deskAUserId, staff_role: "receptionist", title: "Front Desk Coordinator", is_active: true, created_at: nowIso, updated_at: nowIso },
      { id: "cs-4", clinic_id: clinicBId, user_id: ownerBId, staff_role: "clinic_owner", title: "Clinic Owner", is_active: true, created_at: nowIso, updated_at: nowIso },
    ],
    doctors: [
      {
        id: docA1Id,
        clinic_id: clinicAId,
        user_id: ownerAId,
        full_name: "Dr. Arvind Verma",
        registration_number: "UPMC-44218",
        specialization: "Internal Medicine & Diabetology",
        qualification: "MBBS, MD (Medicine)",
        consultation_fee_inr: 500,
        is_active: true,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: docA2Id,
        clinic_id: clinicAId,
        user_id: docAUserId,
        full_name: "Dr. Neha Shukla",
        registration_number: "UPMC-51892",
        specialization: "General Medicine & Preventive Care",
        qualification: "MBBS, DNB",
        consultation_fee_inr: 400,
        is_active: true,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: docB1Id,
        clinic_id: clinicBId,
        user_id: ownerBId,
        full_name: "Dr. Rajesh Mishra",
        registration_number: "UPMC-39104",
        specialization: "Family Medicine & Pediatrics",
        qualification: "MBBS, MD (Pediatrics)",
        consultation_fee_inr: 450,
        is_active: true,
        created_at: nowIso,
        updated_at: nowIso,
      },
    ],
    doctor_availability: [
      { id: "da-1", clinic_id: clinicAId, doctor_id: docA1Id, day_of_week: 1, start_time: "09:30", end_time: "13:30", slot_duration_minutes: 15, is_active: true },
      { id: "da-2", clinic_id: clinicAId, doctor_id: docA1Id, day_of_week: 2, start_time: "09:30", end_time: "13:30", slot_duration_minutes: 15, is_active: true },
      { id: "da-3", clinic_id: clinicAId, doctor_id: docA1Id, day_of_week: 3, start_time: "16:30", end_time: "20:00", slot_duration_minutes: 15, is_active: true },
      { id: "da-4", clinic_id: clinicAId, doctor_id: docA2Id, day_of_week: 1, start_time: "10:00", end_time: "14:00", slot_duration_minutes: 15, is_active: true },
      { id: "da-5", clinic_id: clinicBId, doctor_id: docB1Id, day_of_week: 1, start_time: "10:00", end_time: "14:00", slot_duration_minutes: 20, is_active: true },
    ],
    patients: [
      { id: p1Id, user_id: patientUserId, full_name: "Rahul Sharma", phone: "919839112233", age: 38, date_of_birth: null, gender: "male", email: "rahul@patient.demo", city: "Kanpur", is_demo: true, created_at: nowIso, updated_at: nowIso },
      { id: p2Id, user_id: null, full_name: "Sunita Devi", phone: "919839223344", age: 54, date_of_birth: null, gender: "female", email: null, city: "Kanpur", is_demo: true, created_at: nowIso, updated_at: nowIso },
      { id: p3Id, user_id: null, full_name: "Ankit Gupta", phone: "919839334455", age: 29, date_of_birth: null, gender: "male", email: null, city: "Kanpur", is_demo: true, created_at: nowIso, updated_at: nowIso },
      { id: p4Id, user_id: null, full_name: "Meera Pandey", phone: "919415445566", age: 42, date_of_birth: null, gender: "female", email: null, city: "Varanasi", is_demo: true, created_at: nowIso, updated_at: nowIso },
      { id: p5Id, user_id: null, full_name: "Vivek Srivastava", phone: "919415556677", age: 47, date_of_birth: null, gender: "male", email: null, city: "Varanasi", is_demo: true, created_at: nowIso, updated_at: nowIso },
    ],
    clinic_patients: [
      { id: "cp-1", clinic_id: clinicAId, patient_id: p1Id, clinic_patient_code: "AAS-0001", registered_via: "whatsapp_qr", onboarding_state: "confirmed", last_visit_at: twoHoursAgo, administrative_notes: "Prefers morning slots", is_active: true, created_at: nowIso, updated_at: nowIso },
      { id: "cp-2", clinic_id: clinicAId, patient_id: p2Id, clinic_patient_code: "AAS-0002", registered_via: "manual", onboarding_state: "confirmed", last_visit_at: oneDayAgo, administrative_notes: "Calls with son for scheduling", is_active: true, created_at: nowIso, updated_at: nowIso },
      { id: "cp-3", clinic_id: clinicAId, patient_id: p3Id, clinic_patient_code: "AAS-0003", registered_via: "whatsapp_qr", onboarding_state: "confirmed", last_visit_at: nowIso, administrative_notes: null, is_active: true, created_at: nowIso, updated_at: nowIso },
      { id: "cp-4", clinic_id: clinicBId, patient_id: p4Id, clinic_patient_code: "KAS-0001", registered_via: "whatsapp_qr", onboarding_state: "confirmed", last_visit_at: nowIso, administrative_notes: null, is_active: true, created_at: nowIso, updated_at: nowIso },
      { id: "cp-5", clinic_id: clinicBId, patient_id: p5Id, clinic_patient_code: "KAS-0002", registered_via: "manual", onboarding_state: "confirmed", last_visit_at: null, administrative_notes: null, is_active: true, created_at: nowIso, updated_at: nowIso },
    ],
    patient_consents: [
      { id: "pc-1", clinic_id: clinicAId, patient_id: p1Id, channel: "whatsapp", status: "granted", consent_version: APP_BRAND.consentVersion, source: "whatsapp_qr", granted_at: nowIso, withdrawn_at: null, updated_at: nowIso },
      { id: "pc-2", clinic_id: clinicAId, patient_id: p2Id, channel: "whatsapp", status: "granted", consent_version: APP_BRAND.consentVersion, source: "clinic_registration", granted_at: nowIso, withdrawn_at: null, updated_at: nowIso },
      { id: "pc-3", clinic_id: clinicAId, patient_id: p3Id, channel: "whatsapp", status: "granted", consent_version: APP_BRAND.consentVersion, source: "whatsapp_qr", granted_at: nowIso, withdrawn_at: null, updated_at: nowIso },
      { id: "pc-4", clinic_id: clinicBId, patient_id: p4Id, channel: "whatsapp", status: "granted", consent_version: APP_BRAND.consentVersion, source: "whatsapp_qr", granted_at: nowIso, withdrawn_at: null, updated_at: nowIso },
      { id: "pc-5", clinic_id: clinicBId, patient_id: p5Id, channel: "whatsapp", status: "pending", consent_version: APP_BRAND.consentVersion, source: "clinic_registration", granted_at: null, withdrawn_at: null, updated_at: nowIso },
    ],
    conversations: [
      {
        id: conv1Id,
        clinic_id: clinicAId,
        patient_id: p1Id,
        whatsapp_phone: "919839112233",
        last_message_preview: "Can I confirm my follow-up slot for 11:00 AM tomorrow?",
        last_message_at: twoHoursAgo,
        last_inbound_at: twoHoursAgo,
        unread_count: 1,
        status: "open",
        internal_notes: "Patient confirmed association via QR scan.",
        is_demo: true,
        created_at: oneDayAgo,
        updated_at: twoHoursAgo,
      },
      {
        id: conv2Id,
        clinic_id: clinicAId,
        patient_id: p2Id,
        whatsapp_phone: "919839223344",
        last_message_preview: "Template: Follow-up reminder scheduled",
        last_message_at: oneDayAgo,
        last_inbound_at: oneDayAgo,
        unread_count: 0,
        status: "open",
        internal_notes: null,
        is_demo: true,
        created_at: oneDayAgo,
        updated_at: oneDayAgo,
      },
      {
        id: conv3Id,
        clinic_id: clinicAId,
        patient_id: p3Id,
        whatsapp_phone: "919839334455",
        last_message_preview: "Thank you, I received the clinic timing.",
        last_message_at: nowIso,
        last_inbound_at: nowIso,
        unread_count: 1,
        status: "open",
        internal_notes: null,
        is_demo: true,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: convB1Id,
        clinic_id: clinicBId,
        patient_id: p4Id,
        whatsapp_phone: "919415445566",
        last_message_preview: `Hello ${APP_BRAND.name} VNS_KASHI_202`,
        last_message_at: nowIso,
        last_inbound_at: nowIso,
        unread_count: 1,
        status: "open",
        internal_notes: "Tenant B isolated conversation",
        is_demo: true,
        created_at: nowIso,
        updated_at: nowIso,
      },
    ],
    messages: [
      {
        id: "m-1",
        conversation_id: conv1Id,
        clinic_id: clinicAId,
        patient_id: p1Id,
        wa_message_id: "wamid.DEMO_1001",
        direction: "inbound",
        sender_type: "patient",
        sender_user_id: null,
        recipient_phone_number_id: "demo-phone-id",
        message_type: "text",
        template_name: null,
        body: `Hello ${APP_BRAND.name} KNP_AASTHA_101`,
        delivery_status: "received",
        failure_reason: null,
        is_demo: true,
        sent_at: oneDayAgo,
        created_at: oneDayAgo,
        updated_at: oneDayAgo,
      },
      {
        id: "m-2",
        conversation_id: conv1Id,
        clinic_id: clinicAId,
        patient_id: p1Id,
        wa_message_id: "wamid.DEMO_1002",
        direction: "outbound",
        sender_type: "system",
        sender_user_id: null,
        recipient_phone_number_id: "demo-phone-id",
        message_type: "template",
        template_name: "clinic_association_confirm",
        body: `Welcome to ${APP_BRAND.name}! Connected to Aastha Care Clinic (Demo), Kanpur. Reply here for appointments and generic reminders.`,
        delivery_status: "read",
        failure_reason: null,
        is_demo: true,
        sent_at: oneDayAgo,
        created_at: oneDayAgo,
        updated_at: oneDayAgo,
      },
      {
        id: "m-3",
        conversation_id: conv1Id,
        clinic_id: clinicAId,
        patient_id: p1Id,
        wa_message_id: "wamid.DEMO_1003",
        direction: "inbound",
        sender_type: "patient",
        sender_user_id: null,
        recipient_phone_number_id: "demo-phone-id",
        message_type: "text",
        template_name: null,
        body: "Can I confirm my follow-up slot for 11:00 AM tomorrow?",
        delivery_status: "received",
        failure_reason: null,
        is_demo: true,
        sent_at: twoHoursAgo,
        created_at: twoHoursAgo,
        updated_at: twoHoursAgo,
      },
      {
        id: "m-4",
        conversation_id: conv2Id,
        clinic_id: clinicAId,
        patient_id: p2Id,
        wa_message_id: "wamid.DEMO_1004",
        direction: "outbound",
        sender_type: "staff",
        sender_user_id: deskAUserId,
        recipient_phone_number_id: "demo-phone-id",
        message_type: "template",
        template_name: "followup_reminder_v2",
        body: "Hello Sunita Devi, this is a friendly reminder from Aastha Care Clinic (Demo) regarding your upcoming follow-up visit. Reply YES to request an appointment or STOP to opt out.",
        delivery_status: "delivered",
        failure_reason: null,
        is_demo: true,
        sent_at: oneDayAgo,
        created_at: oneDayAgo,
        updated_at: oneDayAgo,
      },
      {
        id: "m-5",
        conversation_id: conv3Id,
        clinic_id: clinicAId,
        patient_id: p3Id,
        wa_message_id: "wamid.DEMO_1005",
        direction: "inbound",
        sender_type: "patient",
        sender_user_id: null,
        recipient_phone_number_id: "demo-phone-id",
        message_type: "text",
        template_name: null,
        body: "Thank you, I received the clinic timing.",
        delivery_status: "received",
        failure_reason: null,
        is_demo: true,
        sent_at: nowIso,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: "m-6",
        conversation_id: convB1Id,
        clinic_id: clinicBId,
        patient_id: p4Id,
        wa_message_id: "wamid.DEMO_2001",
        direction: "inbound",
        sender_type: "patient",
        sender_user_id: null,
        recipient_phone_number_id: "demo-phone-id",
        message_type: "text",
        template_name: null,
        body: `Hello ${APP_BRAND.name} VNS_KASHI_202`,
        delivery_status: "received",
        failure_reason: null,
        is_demo: true,
        sent_at: nowIso,
        created_at: nowIso,
        updated_at: nowIso,
      },
    ],
    webhook_events: [],
    appointments: [
      { id: appt1Id, clinic_id: clinicAId, patient_id: p1Id, doctor_id: docA1Id, appointment_date: today, start_time: "10:00", end_time: "10:15", appointment_type: "consultation", consultation_mode: "physical", status: "completed", reason: "General checkup", notes: "General checkup", cancellation_reason: null, created_by: deskAUserId, is_demo: true, created_at: nowIso, updated_at: nowIso },
      { id: appt2Id, clinic_id: clinicAId, patient_id: p2Id, doctor_id: docA1Id, appointment_date: today, start_time: "11:00", end_time: "11:15", appointment_type: "follow_up", consultation_mode: "physical", status: "confirmed", reason: "Routine follow-up", notes: "Routine follow-up", cancellation_reason: null, created_by: deskAUserId, is_demo: true, created_at: nowIso, updated_at: nowIso },
      { id: appt3Id, clinic_id: clinicAId, patient_id: p3Id, doctor_id: docA2Id, appointment_date: addDaysIsoDate(today, 1), start_time: "10:30", end_time: "10:45", appointment_type: "teleconsult", consultation_mode: "online_video", status: "requested", reason: "Follow-up fever review", notes: "Requested via WhatsApp", cancellation_reason: null, created_by: deskAUserId, is_demo: true, created_at: nowIso, updated_at: nowIso },
      { id: appt4Id, clinic_id: clinicAId, patient_id: p1Id, doctor_id: docA1Id, appointment_date: addDaysIsoDate(today, 2), start_time: "11:30", end_time: "11:45", appointment_type: "follow_up", consultation_mode: "physical", status: "confirmed", reason: "Follow-up visit", notes: "Follow-up visit", cancellation_reason: null, created_by: ownerAId, is_demo: true, created_at: nowIso, updated_at: nowIso },
      { id: apptB1Id, clinic_id: clinicBId, patient_id: p4Id, doctor_id: docB1Id, appointment_date: today, start_time: "11:00", end_time: "11:20", appointment_type: "consultation", consultation_mode: "physical", status: "confirmed", reason: "First consultation", notes: "First consultation", cancellation_reason: null, created_by: ownerBId, is_demo: true, created_at: nowIso, updated_at: nowIso },
    ],
    callback_requests: [
      {
        id: "cb-1",
        clinic_id: clinicAId,
        patient_id: p2Id,
        preferred_time: "Today, 5:00 PM – 6:00 PM",
        status: "pending",
        notes: "Requested via WhatsApp",
        is_demo: true,
        created_at: nowIso,
        updated_at: nowIso,
      },
    ],
    patient_portal_tokens: [],
    followups: [
      {
        id: fu1Id,
        clinic_id: clinicAId,
        patient_id: p1Id,
        doctor_id: docA1Id,
        appointment_id: appt1Id,
        followup_date: addDaysIsoDate(today, 7),
        reason_summary: "7-day routine review",
        clinical_note: "Review fasting & post-meal glucose log before adjusting diet guidance (restricted to clinical staff).",
        status: "upcoming",
        patient_response: null,
        booked_appointment_id: null,
        created_by: ownerAId,
        is_demo: true,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: fu2Id,
        clinic_id: clinicAId,
        patient_id: p2Id,
        doctor_id: docA1Id,
        appointment_id: appt2Id,
        followup_date: addDaysIsoDate(today, 1),
        reason_summary: "BP monitoring check-in",
        clinical_note: "Verify morning readings log (restricted to clinical staff).",
        status: "reminder_sent",
        patient_response: null,
        booked_appointment_id: null,
        created_by: ownerAId,
        is_demo: true,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: fu3Id,
        clinic_id: clinicAId,
        patient_id: p3Id,
        doctor_id: docA2Id,
        appointment_id: null,
        followup_date: addDaysIsoDate(today, -2),
        reason_summary: "Missed follow-up check",
        clinical_note: "Ensure fever has resolved (restricted to clinical staff).",
        status: "overdue",
        patient_response: null,
        booked_appointment_id: null,
        created_by: docAUserId,
        is_demo: true,
        created_at: nowIso,
        updated_at: nowIso,
      },
    ],
    followup_reminders: [
      {
        id: "fr-1",
        followup_id: fu1Id,
        clinic_id: clinicAId,
        patient_id: p1Id,
        scheduled_for: new Date(Date.now() - 60 * 1000).toISOString(), // due now for demo testing!
        channel: "whatsapp",
        template_name: "followup_reminder_v2",
        status: "scheduled",
        sent_at: null,
        message_id: null,
        error_message: null,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: "fr-2",
        followup_id: fu2Id,
        clinic_id: clinicAId,
        patient_id: p2Id,
        scheduled_for: oneDayAgo,
        channel: "whatsapp",
        template_name: "followup_reminder_v2",
        status: "sent",
        sent_at: oneDayAgo,
        message_id: "m-4",
        error_message: null,
        created_at: oneDayAgo,
        updated_at: oneDayAgo,
      },
    ],
    laboratories: [
      { id: lab1Id, name: "Kanpur Diagnostic Centre (Demo)", city: "Kanpur", address: "Swaroop Nagar, Kanpur", phone: "915122550011", email: "orders@kanpurdiag.example", accreditation: "Accreditation Pending Verification (Demo)", license_number: "UP-LAB-KNP-001", service_areas: ["Civil Lines", "Swaroop Nagar", "Kakadeo", "Kidwai Nagar"], approval_status: "approved", is_active: true, is_demo: true, created_at: nowIso },
      { id: lab2Id, name: "Banaras PathCare Labs (Demo)", city: "Varanasi", address: "Lanka Main Road, Varanasi", phone: "915422310022", email: "orders@banaraspath.example", accreditation: "Accreditation Pending Verification (Demo)", license_number: "UP-LAB-VNS-002", service_areas: ["Lanka", "Sigra", "Bhelupur", "Assi"], approval_status: "approved", is_active: true, is_demo: true, created_at: nowIso },
    ],
    lab_tests: [
      { id: testCbcId, laboratory_id: lab1Id, code: "CBC", name: "Complete Blood Count (CBC)", category: "Hematology", sample_type: "Blood (EDTA)", price_inr: 350, turnaround_hours: 12, home_collection_available: true, requires_authorization: false, is_active: true },
      { id: testHba1cId, laboratory_id: lab1Id, code: "HBA1C", name: "HbA1c (Glycated Hemoglobin)", category: "Diabetes", sample_type: "Blood (EDTA)", price_inr: 550, turnaround_hours: 18, home_collection_available: true, requires_authorization: true, is_active: true },
      { id: testLipidId, laboratory_id: lab1Id, code: "LIPID", name: "Lipid Profile", category: "Biochemistry", sample_type: "Blood (Serum)", price_inr: 700, turnaround_hours: 24, home_collection_available: true, requires_authorization: true, is_active: true },
      { id: testTshId, laboratory_id: lab2Id, code: "TSH", name: "Thyroid Profile (TSH, T3, T4)", category: "Endocrinology", sample_type: "Blood (Serum)", price_inr: 650, turnaround_hours: 24, home_collection_available: true, requires_authorization: true, is_active: true },
      { id: testLftId, laboratory_id: lab2Id, code: "LFT", name: "Liver Function Test (LFT)", category: "Biochemistry", sample_type: "Blood (Serum)", price_inr: 600, turnaround_hours: 18, home_collection_available: true, requires_authorization: true, is_active: true },
    ],
    lab_orders: [
      { id: labOrd1Id, clinic_id: clinicAId, patient_id: p1Id, doctor_id: docA1Id, laboratory_id: lab1Id, collection_type: "home_collection", preferred_date: addDaysIsoDate(today, 1), status: "confirmed", total_amount_inr: 900, report_file_path: null, clinical_authorization_confirmed: true, notes: "Fasting morning collection requested", is_demo: true, created_at: nowIso, updated_at: nowIso },
    ],
    lab_order_items: [
      { id: "loi-1", lab_order_id: labOrd1Id, lab_test_id: testCbcId, test_name_snapshot: "Complete Blood Count (CBC)", price_inr: 350 },
      { id: "loi-2", lab_order_id: labOrd1Id, lab_test_id: testHba1cId, test_name_snapshot: "HbA1c (Glycated Hemoglobin)", price_inr: 550 },
    ],
    pharmacies: [
      { id: pharm1Id, name: "Shree Ganesh Medical Store (Demo)", city: "Kanpur", address: "Arya Nagar Crossing, Kanpur", phone: "915122540088", email: "rx@ganeshmedical.example", drug_license_number: "UP-DL-KNP-20B-8812", approval_status: "approved", is_active: true, is_demo: true, created_at: nowIso },
      { id: pharm2Id, name: "Varanasi MedPlus Partner (Demo)", city: "Varanasi", address: "Bhelupur Square, Varanasi", phone: "915422400099", email: "rx@vnsmedpartner.example", drug_license_number: "UP-DL-VNS-20B-4419", approval_status: "approved", is_active: true, is_demo: true, created_at: nowIso },
    ],
    prescriptions: [
      { id: rx1Id, clinic_id: clinicAId, patient_id: p1Id, doctor_id: docA1Id, appointment_id: appt1Id, file_path: null, summary_notes: "Prescription verified by Dr. Arvind Verma (restricted from receptionists).", verified_by_doctor: true, issued_at: nowIso, is_demo: true },
    ],
    medicine_orders: [
      { id: medOrd1Id, clinic_id: clinicAId, patient_id: p1Id, pharmacy_id: pharm1Id, prescription_id: rx1Id, status: "prescription_verification_pending", quoted_amount_inr: 420, patient_approved_at: null, rejection_reason: null, delivery_address: "Civil Lines, Kanpur", notes: "Awaiting pharmacist prescription check", is_demo: true, created_at: nowIso, updated_at: nowIso },
    ],
    medicine_order_items: [
      { id: "moi-1", medicine_order_id: medOrd1Id, medicine_name: "As per attached verified prescription (Demo item)", dosage_instruction: "Per doctor instruction", quantity: 1, unit_price_inr: 420 },
    ],
    notifications: [
      { id: "n-1", clinic_id: clinicAId, user_id: null, title: "Unread WhatsApp message", body: "Rahul Sharma asked about tomorrow's 11:00 AM slot.", category: "whatsapp", is_read: false, link_url: "/dashboard/inbox", created_at: twoHoursAgo },
      { id: "n-2", clinic_id: clinicAId, user_id: null, title: "Overdue follow-up", body: "Ankit Gupta has an overdue follow-up reminder.", category: "followup", is_read: false, link_url: "/dashboard/followups", created_at: nowIso },
    ],
    audit_logs: [
      { id: "al-1", actor_user_id: adminUserId, actor_role: "super_admin", clinic_id: clinicAId, action: "clinic.activated", entity_type: "clinic", entity_id: clinicAId, metadata: { source: "demo_seed" }, ip_address: "127.0.0.1", created_at: nowIso },
    ],
    subscription_plans: [
      { id: planStarterId, code: "starter", name: "Starter Clinic", monthly_price_inr: 999, max_doctors: 2, max_staff: 4, monthly_wa_quota: 1000, features: ["WhatsApp QR Onboarding", "Patient Records", "Appointments", "Follow-up Reminders"], is_active: true },
      { id: planGrowthId, code: "growth", name: "Growth Clinic", monthly_price_inr: 2499, max_doctors: 6, max_staff: 12, monthly_wa_quota: 4000, features: ["Everything in Starter", "Lab Booking Workflow", "Prescription Ordering", "Clinic Analytics"], is_active: true },
      { id: planNetworkId, code: "multi_branch", name: "Multi-Branch Network", monthly_price_inr: 5999, max_doctors: 20, max_staff: 40, monthly_wa_quota: 15000, features: ["Everything in Growth", "Dedicated Onboarding", "Priority Support", "Custom WhatsApp Number"], is_active: true },
    ],
    clinic_subscriptions: [
      { id: "sub-1", clinic_id: clinicAId, plan_id: planGrowthId, status: "active", current_period_start: nowIso, current_period_end: thirtyDaysLater },
      { id: "sub-2", clinic_id: clinicBId, plan_id: planStarterId, status: "trial", current_period_start: nowIso, current_period_end: thirtyDaysLater },
    ],
    support_tickets: [
      { id: "st-1", clinic_id: clinicAId, created_by: ownerAId, subject: "Template approval guidance for Meta Business Manager", message: "Please share checklist for approving our clinic reminder template.", priority: "normal", status: "open", created_at: nowIso, updated_at: nowIso },
    ],
    contact_inquiries: [
      { id: "ci-1", name: "Dr. Manish Trivedi", clinic_name: "Trivedi Health Care", city: "Kanpur", phone: "919839990011", email: "manish@example.com", message: "Interested in WhatsApp follow-up demo for our 2-doctor clinic.", status: "new", created_at: nowIso },
    ],
  };
}
