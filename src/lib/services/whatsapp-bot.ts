import { APP_BRAND, PILOT_FEATURES } from "@/lib/constants";
import { getServerConfig } from "@/lib/env";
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

const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatShortDay(isoDate: string): string {
  const [, m, d] = isoDate.split("-").map(Number);
  return `${d} ${SHORT_MONTHS[(m || 1) - 1] ?? ""}`.trim();
}

function formatDayWithWeekday(isoDate: string): string {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  return `${SHORT_DAYS[dt.getUTCDay()]}, ${formatShortDay(isoDate)}`;
}

function formatFullDisplayDate(isoDate: string): string {
  const [y] = isoDate.split("-");
  return `${formatShortDay(isoDate)} ${y}`;
}

function buildQuickDateOptions(): Array<{
  id: string;
  title: string;
  description: string;
  isoDate: string;
}> {
  const today = todayIsoDate();
  return Array.from({ length: 7 }).map((_, i) => {
    const isoDate = addDaysIsoDate(today, i);
    const title =
      i === 0
        ? `Today, ${formatShortDay(isoDate)}`
        : i === 1
        ? `Tomorrow, ${formatShortDay(isoDate)}`
        : formatDayWithWeekday(isoDate);
    return {
      id: `date_${isoDate}`,
      title: title.slice(0, 24),
      description: formatFullDisplayDate(isoDate),
      isoDate,
    };
  });
}

function buildQuickDateList() {
  return {
    buttonText: "Choose Date",
    sectionTitle: "Next 7 Days",
    rows: buildQuickDateOptions().map(({ id, title, description }) => ({
      id,
      title,
      description,
    })),
  };
}

function parseQuickDateSelection(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const upper = trimmed.toUpperCase();
  const options = buildQuickDateOptions();
  for (const opt of options) {
    if (upper === opt.title.toUpperCase() || upper === opt.id.toUpperCase()) {
      return opt.isoDate;
    }
  }
  if (upper.startsWith("TODAY")) return options[0].isoDate;
  if (upper.startsWith("TOMORROW")) return options[1].isoDate;
  return null;
}

function buildDatePromptInteractive(): Pick<
  BotReplyResult,
  "interactiveFlow" | "interactiveList"
> {
  const flowId = getServerConfig().whatsappDateFlowId;
  if (flowId) {
    return {
      interactiveFlow: {
        flowId,
        ctaText: "Choose Date",
        screenId: "DATE_SCREEN",
        flowToken: `visit_date_${Date.now()}`,
      },
    };
  }
  return { interactiveList: buildQuickDateList() };
}

export const MAIN_MENU_BUTTONS: Array<{ id: string; title: string }> = [
  { id: "1", title: "My Follow-up" },
  { id: "2", title: "Book Appointment" },
  { id: "3", title: "Contact Clinic" },
];

const MENU_ONLY_BUTTON: Array<{ id: string; title: string }> = [
  { id: "menu", title: "Menu" },
];

function logContactClinicRequest(params: {
  clinic: ClinicRecord;
  patient: PatientRecord;
  conversation: ConversationRecord;
  preferredTime?: string;
  nowIso: string;
}): string {
  const db = getStore();
  const existingPending = db.callback_requests.find(
    (cb) =>
      cb.clinic_id === params.clinic.id &&
      cb.patient_id === params.patient.id &&
      cb.status === "pending"
  );
  if (existingPending) return existingPending.id;

  const cbId = generateId();
  db.callback_requests.unshift({
    id: cbId,
    clinic_id: params.clinic.id,
    patient_id: params.patient.id,
    preferred_time: params.preferredTime || "Requested via WhatsApp",
    status: "pending",
    notes: "Contact clinic requested via WhatsApp",
    is_demo: params.conversation.is_demo,
    created_at: params.nowIso,
    updated_at: params.nowIso,
  });

  db.notifications.unshift({
    id: generateId(),
    clinic_id: params.clinic.id,
    user_id: null,
    title: "Clinic callback requested",
    body: `${params.patient.full_name} tapped Contact Clinic on WhatsApp.`,
    category: "callback",
    is_read: false,
    link_url: "/dashboard/appointments",
    created_at: params.nowIso,
  });

  commitStore();
  return cbId;
}

function buildContactClinicReply(params: {
  clinic: ClinicRecord;
  patient: PatientRecord;
  conversation: ConversationRecord;
  nowIso: string;
}): BotReplyResult {
  const cbId = logContactClinicRequest(params);
  params.conversation.bot_state = { step: "idle", draft: {} };
  return {
    replyText: [
      `*${params.clinic.name}*`,
      `Address: ${params.clinic.address}`,
      ``,
      `Your request has been sent to the clinic desk. Our team will reach out to you shortly.`,
    ].join("\n"),
    action: "callback_created",
    createdEntityId: cbId,
    interactiveButtons: MENU_ONLY_BUTTON,
  };
}

export function buildMainMenuMessage(clinicName: string): string {
  return [
    `*${APP_BRAND.name} — ${clinicName}*`,
    `How can we help you today? Tap an option below.`,
  ].join("\n");
}

export interface BotReplyResult {
  replyText: string;
  templateName?: string;
  interactiveButtons?: Array<{ id: string; title: string }>;
  interactiveList?: {
    buttonText: string;
    sectionTitle: string;
    rows: Array<{ id: string; title: string; description?: string }>;
  };
  interactiveFlow?: {
    flowId: string;
    ctaText: string;
    screenId: string;
    flowToken?: string;
    data?: Record<string, unknown>;
  };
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
      `*Your Follow-up*`,
      `Clinic: ${params.clinic.name}`,
      `Doctor: ${doctor?.full_name || "Assigned Doctor"}`,
      followup
        ? `Next Date: ${formatFullDisplayDate(followup.followup_date)}\nStatus: ${followup.status.replace(/_/g, " ")}`
        : `No upcoming follow-up date is scheduled yet.`,
      ``,
      ...(PILOT_FEATURES.onlineConsultations
        ? [
            `Reply with an option:`,
            `1. Request Online Consultation`,
            `2. Book Physical Visit`,
            `3. Remind Me Later`,
            `4. Contact Clinic`,
          ]
        : [`Tap an option below to continue.`]),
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
      const interactive = buildDatePromptInteractive();
      return {
        replyText: [
          `*Book a Visit — ${params.clinic.name}*`,
          interactive.interactiveFlow
            ? `Tap *Choose Date* below to pick your preferred visit date.`
            : `Tap *Choose Date* below to pick from the next 7 days (or reply YYYY-MM-DD).`,
        ].join("\n"),
        action: "prompt_next_step",
        ...interactive,
      };
    }
    if (upper === "REMIND ME LATER" || raw === remindKey) {
      params.conversation.bot_state = { step: "idle", draft: {} };
      return {
        replyText:
          "Okay! We will send you a polite reminder closer to your follow-up date.",
        action: "remind_later",
        interactiveButtons: MENU_ONLY_BUTTON,
      };
    }
    if (upper === "CONTACT CLINIC" || raw === contactKey) {
      return buildContactClinicReply({
        clinic: params.clinic,
        patient: params.patient,
        conversation: params.conversation,
        nowIso,
      });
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
          : [`Tap an option below to continue.`]),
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

  if (
    upper === "CONTACT CLINIC" ||
    upper === "DOCTOR CALLBACK" ||
    (state.step === "menu" && raw === "3")
  ) {
    return buildContactClinicReply({
      clinic: params.clinic,
      patient: params.patient,
      conversation: params.conversation,
      nowIso,
    });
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
      interactiveButtons: MENU_ONLY_BUTTON,
    };
  }

  if (state.step === "menu" && raw === "5") {
    return buildContactClinicReply({
      clinic: params.clinic,
      patient: params.patient,
      conversation: params.conversation,
      nowIso,
    });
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

  // Physical appointment date capture (date-only for pilot — clinic desk assigns time slot)
  if (state.step === "physical_date") {
    const dateVal = parseQuickDateSelection(raw);
    if (!dateVal) {
      return {
        replyText:
          "Please tap *Choose Date* below to pick a day, or reply with a date in YYYY-MM-DD format.",
        action: "prompt_next_step",
        ...buildDatePromptInteractive(),
      };
    }

    const doctor = db.doctors.find((d) => d.clinic_id === params.clinic.id);
    const apptId = generateId();
    db.appointments.unshift({
      id: apptId,
      clinic_id: params.clinic.id,
      patient_id: params.patient.id,
      doctor_id: doctor?.id || "",
      appointment_date: dateVal,
      start_time: "10:00",
      end_time: "10:15",
      appointment_type: "consultation",
      consultation_mode: "physical",
      status: "requested",
      reason: "Routine visit",
      notes: "Physical visit requested via WhatsApp (date-only pilot)",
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
      body: `${params.patient.full_name} requested a visit on ${formatFullDisplayDate(dateVal)}.`,
      category: "appointment",
      is_read: false,
      link_url: "/dashboard/appointments",
      created_at: nowIso,
    });

    params.conversation.bot_state = { step: "idle", draft: {} };
    commitStore();

    return {
      replyText: [
        `Your visit request at *${params.clinic.name}* for *${formatFullDisplayDate(dateVal)}* is received (Pending).`,
        `The clinic desk will confirm your visit shortly.`,
      ].join("\n"),
      action: "physical_request_created",
      createdEntityId: apptId,
      interactiveButtons: [{ id: "menu", title: "Menu" }],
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
      replyText: `Got it! Your request (${raw.slice(0, 100)}) has been sent to ${params.clinic.name}. Our team will reach out shortly.`,
      action: "callback_created",
      createdEntityId: cbId,
      interactiveButtons: MENU_ONLY_BUTTON,
    };
  }

  // Safe polite fallback for random / unrecognized messages (never give medical advice)
  return {
    replyText: `Sorry, I didn't understand that message.\n\nTap *Menu* below to see options for *${params.clinic.name}*.\nReply *STOP* anytime to pause reminders.`,
    action: "menu_shown",
    interactiveButtons: MENU_ONLY_BUTTON,
  };
}
