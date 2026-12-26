import { APP_BRAND, PILOT_FEATURES } from "@/lib/constants";
import { generateId } from "@/lib/auth/crypto";
import { commitStore, getStore } from "@/lib/repositories";
import { addDaysIsoDate, todayIsoDate } from "@/lib/utils";
import { createPatientPortalLink } from "./portal-token";
import type { ClinicRecord, ConversationRecord, PatientRecord } from "@/lib/types";

export function buildWelcomeMessage(params: {
  patientName: string;
  doctorName: string;
  clinicName: string;
  followupDate: string;
}): string {
  return [
    `Hello ${params.patientName}!`,
    ``,
    `Welcome to ${APP_BRAND.name}.`,
    ``,
    `You have been registered with Dr. ${params.doctorName.replace(/^Dr\.?\s*/i, "")} at ${params.clinicName}.`,
    ``,
    `Your next follow-up is scheduled for ${params.followupDate}.`,
    ``,
    `We will help you stay connected with your doctor.`,
    ``,
    `Reply MENU whenever you want to view your available options.`,
  ].join("\n");
}

export const MAIN_MENU_BUTTONS: Array<{ id: string; title: string }> = [
  { id: "1", title: "My Follow-up" },
  { id: "2", title: "Book Appointment" },
  { id: "3", title: "Doctor Callback" },
];

export function buildMainMenuMessage(clinicName: string): string {
  return [
    `*${APP_BRAND.name} — ${clinicName}*`,
    `Please tap an option below:`,
    ``,
    `1. My Follow-up`,
    `2. Book Appointment`,
    `3. Request Doctor Callback`,
  ].join("\n");
}

export interface BotReplyResult {
  replyText: string;
  templateName?: string;
  interactiveButtons?: Array<{ id: string; title: string }>;
  action?:
    | "menu_shown"
    | "followup_shown"
    | "online_request_created"
    | "physical_request_created"
    | "callback_created"
    | "portal_link_sent"
    | "clinic_contact_sent"
    | "remind_later"
    | "prompt_next_step";
  createdEntityId?: string;
}

/**
 * WhatsApp-first patient conversation state machine.
 * Handles MENU, My Follow-up, Online Consultation Request, Physical Appointment Request,
 * Doctor Callback Request, My Health Records (opaque link), and Contact Clinic.
 * Never exposes clinical notes or automatically confirms consultations.
 */
export function handlePatientBotInput(params: {
  clinic: ClinicRecord;
  patient: PatientRecord;
  conversation: ConversationRecord;
  text: string;
}): BotReplyResult | null {
  const db = getStore();
  if (!Array.isArray(db.callback_requests)) {
    db.callback_requests = [];
  }

  const raw = params.text.trim();
  const upper = raw.toUpperCase();
  const state = params.conversation.bot_state || { step: "idle", draft: {} };
  const nowIso = new Date().toISOString();

  // Always allow jumping straight back to main menu
  if (upper === "MENU" || upper === "HI" || upper === "HELLO" || upper === "0") {
    params.conversation.bot_state = { step: "menu", draft: {} };
    return {
      replyText: buildMainMenuMessage(params.clinic.name),
      action: "menu_shown",
      interactiveButtons: MAIN_MENU_BUTTONS,
    };
  }

  // Handle shortcut keywords anytime
  if (upper === "MY FOLLOW-UP" || (state.step === "menu" && raw === "1")) {
    const followup = db.followups
      .filter(
        (f) => f.clinic_id === params.clinic.id && f.patient_id === params.patient.id
      )
      .sort((a, b) => b.followup_date.localeCompare(a.followup_date))[0];
    const doctor = followup
      ? db.doctors.find((d) => d.id === followup.doctor_id)
      : db.doctors.find((d) => d.clinic_id === params.clinic.id);

    params.conversation.bot_state = { step: "followup_menu", draft: {} };

    const lines = [
      `Your Follow-up Details`,
      `Clinic: ${params.clinic.name}`,
      `Doctor: ${doctor?.full_name || "Assigned Doctor"}`,
      followup
        ? `Next Follow-up Date: ${followup.followup_date}\nStatus: ${followup.status.replace(/_/g, " ")}`
        : `No upcoming follow-up date is scheduled yet.`,
      ``,
      `Reply with an option:`,
      ...(PILOT_FEATURES.onlineConsultations
        ? [
            `1. Request Online Consultation`,
            `2. Book Physical Visit`,
            `3. Remind Me Later`,
            `4. Contact Clinic`,
          ]
        : [
            `1. Book Physical Visit`,
            `2. Remind Me Later`,
            `3. Contact Clinic`,
          ]),
    ];
    return {
      replyText: lines.join("\n"),
      action: "followup_shown",
      interactiveButtons: PILOT_FEATURES.onlineConsultations
        ? undefined
        : [
            { id: "1", title: "Book Physical Visit" },
            { id: "2", title: "Remind Me Later" },
            { id: "3", title: "Contact Clinic" },
          ],
    };
  }

  // Sub-menu: inside My Follow-up or Book Appointment
  if (state.step === "followup_menu") {
    if (PILOT_FEATURES.onlineConsultations && raw === "1") {
      params.conversation.bot_state = { step: "online_date", draft: {} };
      return {
        replyText:
          "Online Consultation Request (subject to doctor approval):\nPlease enter your preferred date (e.g. YYYY-MM-DD, like " +
          addDaysIsoDate(todayIsoDate(), 1) +
          ").",
        action: "prompt_next_step",
      };
    }
    const physicalKey = PILOT_FEATURES.onlineConsultations ? "2" : "1";
    const remindKey = PILOT_FEATURES.onlineConsultations ? "3" : "2";
    const contactKey = PILOT_FEATURES.onlineConsultations ? "4" : "3";
    if (upper === "BOOK PHYSICAL VISIT" || raw === physicalKey) {
      params.conversation.bot_state = { step: "physical_date", draft: {} };
      return {
        replyText:
          "Physical Appointment Request:\nPlease enter your preferred date (e.g. YYYY-MM-DD, like " +
          addDaysIsoDate(todayIsoDate(), 1) +
          ").",
        action: "prompt_next_step",
      };
    }
    if (upper === "REMIND ME LATER" || raw === remindKey) {
      params.conversation.bot_state = { step: "idle", draft: {} };
      return {
        replyText:
          "Okay! We will send you a polite reminder closer to your follow-up date. Reply MENU anytime.",
        action: "remind_later",
      };
    }
    if (upper === "CONTACT CLINIC" || raw === contactKey) {
      params.conversation.bot_state = { step: "idle", draft: {} };
      return {
        replyText: `Contact ${params.clinic.name}\nPhone: +${params.clinic.phone}\nAddress: ${params.clinic.address}\n\nReply MENU anytime.`,
        action: "clinic_contact_sent",
      };
    }
  }

  if (upper === "BOOK APPOINTMENT" || (state.step === "menu" && raw === "2")) {
    params.conversation.bot_state = { step: "followup_menu", draft: {} };
    return {
      replyText: [
        `*Book Appointment — ${params.clinic.name}*`,
        ...(PILOT_FEATURES.onlineConsultations
          ? [
              `1. Request Online Consultation`,
              `2. Book Physical Visit`,
              `3. Remind Me Later`,
              `4. Contact Clinic`,
            ]
          : [
              `1. Book Physical Visit`,
              `2. Remind Me Later`,
              `3. Contact Clinic`,
            ]),
      ].join("\n"),
      action: "prompt_next_step",
      interactiveButtons: PILOT_FEATURES.onlineConsultations
        ? undefined
        : [
            { id: "1", title: "Book Physical Visit" },
            { id: "2", title: "Remind Me Later" },
            { id: "3", title: "Contact Clinic" },
          ],
    };
  }

  if (upper === "DOCTOR CALLBACK" || (state.step === "menu" && raw === "3")) {
    params.conversation.bot_state = { step: "callback_time", draft: {} };
    return {
      replyText:
        "Request Doctor Callback:\nPlease reply with a suitable callback date/time (e.g. Today 5:00 PM – 6:00 PM).",
      action: "prompt_next_step",
    };
  }

  if (state.step === "menu" && raw === "4") {
    const link = createPatientPortalLink({
      clinicId: params.clinic.id,
      patientId: params.patient.id,
      ttlHours: 24,
    });
    params.conversation.bot_state = { step: "idle", draft: {} };
    return {
      replyText: [
        `Your Secure Health Records Link (expires in 24 hours):`,
        link.url,
        ``,
        `For your privacy, you will be asked to verify your mobile number before viewing any personal information.`,
      ].join("\n"),
      action: "portal_link_sent",
      createdEntityId: link.token,
    };
  }

  if (state.step === "menu" && raw === "5") {
    params.conversation.bot_state = { step: "idle", draft: {} };
    return {
      replyText: `Contact ${params.clinic.name}\nPhone: +${params.clinic.phone}\nAddress: ${params.clinic.address}\n\nReply MENU anytime.`,
      action: "clinic_contact_sent",
    };
  }

  // Online consultation multi-step capture
  if (state.step === "online_date") {
    const dateVal = /^\d{4}-\d{2}-\d{2}$/.test(raw)
      ? raw
      : addDaysIsoDate(todayIsoDate(), 1);
    params.conversation.bot_state = {
      step: "online_time",
      draft: { ...state.draft, preferredDate: dateVal },
    };
    return {
      replyText: "Preferred time? (e.g. 11:00 or 16:30)",
      action: "prompt_next_step",
    };
  }

  if (state.step === "online_time") {
    const timeVal = /^\d{2}:\d{2}$/.test(raw) ? raw : "11:00";
    params.conversation.bot_state = {
      step: "online_mode",
      draft: { ...state.draft, preferredTime: timeVal },
    };
    return {
      replyText: "Do you prefer Audio or Video call? Reply AUDIO or VIDEO.",
      action: "prompt_next_step",
    };
  }

  if (state.step === "online_mode") {
    const mode = upper.includes("AUDIO") ? "online_audio" : "online_video";
    params.conversation.bot_state = {
      step: "online_reason",
      draft: { ...state.draft, mode },
    };
    return {
      replyText: "Please share a brief reason for your consultation request (1 short line).",
      action: "prompt_next_step",
    };
  }

  if (state.step === "online_reason") {
    const doctor = db.doctors.find((d) => d.clinic_id === params.clinic.id);
    const preferredDate = state.draft?.preferredDate || addDaysIsoDate(todayIsoDate(), 1);
    const startTime = state.draft?.preferredTime || "11:00";
    const [h, m] = startTime.split(":").map(Number);
    const endTotal = (h || 11) * 60 + (m || 0) + 15;
    const endTime = `${String(Math.floor(endTotal / 60) % 24).padStart(2, "0")}:${String(
      endTotal % 60
    ).padStart(2, "0")}`;

    const apptId = generateId();
    db.appointments.unshift({
      id: apptId,
      clinic_id: params.clinic.id,
      patient_id: params.patient.id,
      doctor_id: doctor?.id || "",
      appointment_date: preferredDate,
      start_time: startTime,
      end_time: endTime,
      appointment_type: "teleconsult",
      consultation_mode: state.draft?.mode || "online_video",
      status: "requested", // PENDING — doctor must review & approve!
      reason: raw.slice(0, 200),
      notes: "Requested via WhatsApp (PENDING doctor approval)",
      cancellation_reason: null,
      created_by: null,
      is_demo: params.conversation.is_demo,
      created_at: nowIso,
      updated_at: nowIso,
    });

    db.notifications.unshift({
      id: generateId(),
      clinic_id: params.clinic.id,
      user_id: null,
      title: "New online consultation request (PENDING)",
      body: `${params.patient.full_name} requested ${preferredDate} at ${startTime}.`,
      category: "appointment",
      is_read: false,
      link_url: "/dashboard/appointments",
      created_at: nowIso,
    });

    params.conversation.bot_state = { step: "idle", draft: {} };
    commitStore();

    return {
      replyText: `Thank you! Your online consultation request for ${preferredDate} at ${startTime} has been submitted with status PENDING. Your doctor will review and confirm whether teleconsultation is appropriate. Reply MENU anytime.`,
      action: "online_request_created",
      createdEntityId: apptId,
    };
  }

  // Physical appointment multi-step capture
  if (state.step === "physical_date") {
    const dateVal = /^\d{4}-\d{2}-\d{2}$/.test(raw)
      ? raw
      : addDaysIsoDate(todayIsoDate(), 1);
    params.conversation.bot_state = {
      step: "physical_time",
      draft: { ...state.draft, preferredDate: dateVal },
    };
    return {
      replyText: "Preferred visit time? (e.g. 10:30 or 17:00)",
      action: "prompt_next_step",
    };
  }

  if (state.step === "physical_time") {
    const timeVal = /^\d{2}:\d{2}$/.test(raw) ? raw : "10:30";
    params.conversation.bot_state = {
      step: "physical_reason",
      draft: { ...state.draft, preferredTime: timeVal },
    };
    return {
      replyText: "Optional: brief reason for visit (or reply SKIP).",
      action: "prompt_next_step",
    };
  }

  if (state.step === "physical_reason") {
    const doctor = db.doctors.find((d) => d.clinic_id === params.clinic.id);
    const preferredDate = state.draft?.preferredDate || addDaysIsoDate(todayIsoDate(), 1);
    const startTime = state.draft?.preferredTime || "10:30";
    const [h, m] = startTime.split(":").map(Number);
    const endTotal = (h || 10) * 60 + (m || 30) + 15;
    const endTime = `${String(Math.floor(endTotal / 60) % 24).padStart(2, "0")}:${String(
      endTotal % 60
    ).padStart(2, "0")}`;

    const reasonText = upper === "SKIP" ? "Routine visit" : raw.slice(0, 200);
    const apptId = generateId();
    db.appointments.unshift({
      id: apptId,
      clinic_id: params.clinic.id,
      patient_id: params.patient.id,
      doctor_id: doctor?.id || "",
      appointment_date: preferredDate,
      start_time: startTime,
      end_time: endTime,
      appointment_type: "consultation",
      consultation_mode: "physical",
      status: "requested",
      reason: reasonText,
      notes: "Physical visit requested via WhatsApp",
      cancellation_reason: null,
      created_by: null,
      is_demo: params.conversation.is_demo,
      created_at: nowIso,
      updated_at: nowIso,
    });

    db.notifications.unshift({
      id: generateId(),
      clinic_id: params.clinic.id,
      user_id: null,
      title: "New physical appointment request",
      body: `${params.patient.full_name} requested ${preferredDate} at ${startTime}.`,
      category: "appointment",
      is_read: false,
      link_url: "/dashboard/appointments",
      created_at: nowIso,
    });

    params.conversation.bot_state = { step: "idle", draft: {} };
    commitStore();

    return {
      replyText: `Your physical visit request at ${params.clinic.name} for ${preferredDate} at ${startTime} is received (PENDING). The clinic desk will confirm your available slot shortly. Reply MENU anytime.`,
      action: "physical_request_created",
      createdEntityId: apptId,
    };
  }

  // Callback request capture
  if (state.step === "callback_time") {
    const cbId = generateId();
    db.callback_requests.unshift({
      id: cbId,
      clinic_id: params.clinic.id,
      patient_id: params.patient.id,
      preferred_time: raw.slice(0, 140),
      status: "pending",
      notes: "Requested via WhatsApp",
      is_demo: params.conversation.is_demo,
      created_at: nowIso,
      updated_at: nowIso,
    });

    db.notifications.unshift({
      id: generateId(),
      clinic_id: params.clinic.id,
      user_id: null,
      title: "Doctor callback requested",
      body: `${params.patient.full_name} requested callback: ${raw.slice(0, 60)}.`,
      category: "callback",
      is_read: false,
      link_url: "/dashboard/appointments",
      created_at: nowIso,
    });

    params.conversation.bot_state = { step: "idle", draft: {} };
    commitStore();

    return {
      replyText: `Got it! Your callback request (${raw.slice(0, 100)}) has been sent to ${params.clinic.name}. Reply MENU anytime.`,
      action: "callback_created",
      createdEntityId: cbId,
    };
  }

  // Safe polite fallback for random / unrecognized messages (never give medical advice)
  return {
    replyText: `Sorry, I didn't understand that message.\n\nTap *Menu* below (or reply *MENU*) to view options for *${params.clinic.name}*.\nReply *STOP* anytime to pause reminders.`,
    action: "menu_shown",
    interactiveButtons: [{ id: "menu", title: "Menu" }],
  };
}
