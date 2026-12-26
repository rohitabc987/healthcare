import { APP_BRAND, type MessageDeliveryStatus } from "@/lib/constants";
import { generateId, generateShortId } from "@/lib/auth/crypto";
import { emitInboxEvent } from "@/lib/realtime/events";
import { commitStore, getStore } from "@/lib/repositories";
import { isWithin24Hours, maskPhone, normalizePhone } from "@/lib/utils";
import { sendWhatsAppMessageViaAdapter } from "@/lib/whatsapp/adapter";
import { recordAuditLog } from "./audit";
import {
  buildClinicSearchTokens,
  buildPatientSearchTokens,
} from "./patient-identity";
import {
  buildMainMenuMessage,
  handlePatientBotInput,
  MAIN_MENU_BUTTONS,
} from "./whatsapp-bot";
import type {
  ClinicRecord,
  ConversationRecord,
  MessageRecord,
} from "@/lib/types";

const STATUS_RANK: Record<MessageDeliveryStatus, number> = {
  queued: 1,
  sent: 2,
  delivered: 3,
  read: 4,
  failed: 5,
  received: 4,
};

/**
 * Extracts a clinic code from a QR-prefilled WhatsApp message.
 * Example: "Hello Nivrog KNP_AASTHA_101" -> "KNP_AASTHA_101"
 */
export function extractClinicCodeFromText(text: string): string | null {
  const trimmed = text.trim().toUpperCase();
  const db = getStore();
  // Exact match against registered clinic codes
  for (const clinic of db.clinics) {
    if (trimmed.includes(clinic.clinic_code.toUpperCase())) {
      return clinic.clinic_code;
    }
  }
  const refMatch = trimmed.match(/\(REF:\s*([A-Z0-9_]{5,24})\)/i);
  if (refMatch) return refMatch[1].toUpperCase();
  const brandUpper = APP_BRAND.name.toUpperCase();
  const re = new RegExp(`(?:HELLO\\s+${brandUpper}|YES|CONFIRM)\\s+([A-Z0-9_]{5,24})`, "i");
  const match = trimmed.match(re);
  return match ? match[1].toUpperCase() : null;
}

function redactPayload(raw: Record<string, unknown>): Record<string, unknown> {
  return {
    object: raw.object ?? null,
    entryCount: Array.isArray(raw.entry) ? raw.entry.length : 0,
    redactedAt: new Date().toISOString(),
  };
}

export interface NormalizedInboundMessage {
  waMessageId: string;
  fromPhone: string;
  recipientPhoneNumberId: string | null;
  text: string;
  messageType: "text" | "interactive" | "image" | "document";
  timestampIso: string;
  profileName?: string;
  isDemo: boolean;
  explicitClinicCode?: string;
}

export interface NormalizedStatusUpdate {
  waMessageId: string;
  status: "sent" | "delivered" | "read" | "failed";
  timestampIso: string;
  failureReason?: string | null;
  isDemo: boolean;
}

export interface WebhookProcessResult {
  status: "processed" | "duplicate" | "unmatched_clinic" | "ignored";
  eventKey: string;
  clinicId?: string;
  conversationId?: string;
  messageId?: string;
  note?: string;
}

function findOrCreatePatientForClinic(params: {
  clinic: ClinicRecord;
  phone: string;
  profileName?: string;
  isDemo: boolean;
  confirmed: boolean;
}) {
  const db = getStore();
  const phone = normalizePhone(params.phone);

  // IMPORTANT: Never auto-merge clinical records across clinics.
  // Look up whether this phone already has a relationship WITH THIS SPECIFIC CLINIC.
  const existingLink = db.clinic_patients.find((cp) => {
    if (cp.clinic_id !== params.clinic.id) return false;
    const p = db.patients.find((pat) => pat.id === cp.patient_id);
    return p && normalizePhone(p.phone) === phone;
  });

  if (existingLink) {
    const patient = db.patients.find((p) => p.id === existingLink.patient_id)!;
    if (params.confirmed && existingLink.onboarding_state === "pending_confirmation") {
      existingLink.onboarding_state = "confirmed";
      existingLink.updated_at = new Date().toISOString();
    }
    return { patient, clinicPatient: existingLink, isNewToClinic: false };
  }

  // Create a distinct patient identity scoped to this clinic relationship
  const nowIso = new Date().toISOString();
  const patientId = generateShortId(8);
  const prefix = params.clinic.clinic_code.slice(0, 3).toUpperCase();
  const clinicPatientCode = params.isDemo
    ? `${prefix}-${String(
        db.clinic_patients.filter((cp) => cp.clinic_id === params.clinic.id).length + 1
      ).padStart(4, "0")}`
    : `${prefix}-${patientId.slice(0, 4)}`;
  const fullName = params.profileName?.trim() || `WhatsApp Patient (${maskPhone(phone)})`;
  const healthId = `NVG-${patientId.slice(0, 4)}-${patientId.slice(4)}`;
  const searchTokens = buildPatientSearchTokens({
    fullName,
    phone,
    healthId,
    clinicPatientCode,
  });

  const patient = {
    id: patientId,
    health_id: healthId,
    user_id: null,
    full_name: fullName,
    phone,
    age: null,
    date_of_birth: null,
    gender: null,
    email: null,
    city: params.clinic.city,
    clinic_ids: [params.clinic.id],
    search_tokens: searchTokens,
    clinic_search_tokens: buildClinicSearchTokens(params.clinic.id, searchTokens),
    is_demo: params.isDemo,
    created_at: nowIso,
    updated_at: nowIso,
  };
  db.patients.push(patient);

  const clinicPatient = {
    id: generateId(),
    clinic_id: params.clinic.id,
    patient_id: patientId,
    clinic_patient_code: clinicPatientCode,
    registered_via: "whatsapp_qr" as const,
    onboarding_state: params.confirmed
      ? ("confirmed" as const)
      : ("pending_confirmation" as const),
    last_visit_at: null,
    administrative_notes: "Created via WhatsApp clinic QR onboarding.",
    is_active: true,
    created_at: nowIso,
    updated_at: nowIso,
  };
  db.clinic_patients.push(clinicPatient);

  // Separate consent record per clinic + channel
  db.patient_consents.push({
    id: generateId(),
    clinic_id: params.clinic.id,
    patient_id: patientId,
    channel: "whatsapp",
    status: params.confirmed ? "granted" : "pending",
    consent_version: APP_BRAND.consentVersion,
    source: "whatsapp_qr",
    granted_at: params.confirmed ? nowIso : null,
    withdrawn_at: null,
    updated_at: nowIso,
  });

  return { patient, clinicPatient, isNewToClinic: true };
}

function findOrCreateConversation(
  clinicId: string,
  patientId: string,
  phone: string,
  isDemo: boolean
): ConversationRecord {
  const db = getStore();
  const existing = db.conversations.find(
    (c) => c.clinic_id === clinicId && c.patient_id === patientId
  );
  if (existing) return existing;

  const nowIso = new Date().toISOString();
  const conv: ConversationRecord = {
    id: generateId(),
    clinic_id: clinicId,
    patient_id: patientId,
    whatsapp_phone: normalizePhone(phone),
    last_message_preview: "",
    last_message_at: nowIso,
    last_inbound_at: nowIso,
    unread_count: 0,
    status: "pending_clinic_confirm",
    internal_notes: null,
    is_demo: isDemo,
    created_at: nowIso,
    updated_at: nowIso,
  };
  db.conversations.unshift(conv);
  return conv;
}

export async function processInboundWhatsAppMessage(
  msg: NormalizedInboundMessage,
  meta: { signatureValid: boolean; rawPayload: Record<string, unknown> }
): Promise<WebhookProcessResult> {
  const db = getStore();
  const eventKey = `msg:${msg.waMessageId}`;

  // Idempotency check
  const existingEvent = db.webhook_events.find((e) => e.event_key === eventKey);
  if (existingEvent) {
    return {
      status: "duplicate",
      eventKey,
      note: "Duplicate webhook delivery safely ignored.",
    };
  }

  const nowIso = new Date().toISOString();
  const webhookEvent = {
    id: generateId(),
    provider: msg.isDemo ? "demo_simulator" : "meta_whatsapp",
    event_key: eventKey,
    event_type: "messages",
    signature_valid: meta.signatureValid,
    payload_redacted: redactPayload(meta.rawPayload),
    processing_status: "accepted" as "accepted" | "processed" | "duplicate" | "failed",
    error_message: null as string | null,
    received_at: nowIso,
    processed_at: null as string | null,
  };
  db.webhook_events.unshift(webhookEvent);

  const normalizedFrom = normalizePhone(msg.fromPhone);
  const extractedCode = msg.explicitClinicCode?.toUpperCase() || extractClinicCodeFromText(msg.text);

  let clinic: ClinicRecord | undefined;
  let viaQrCode = false;

  if (extractedCode) {
    clinic = db.clinics.find(
      (c) => c.clinic_code.toUpperCase() === extractedCode && c.status === "active"
    );
    viaQrCode = Boolean(clinic);
  }

  // Dedicated clinic phone number routing (future multi-number support)
  if (!clinic && msg.recipientPhoneNumberId) {
    clinic = db.clinics.find(
      (c) => c.whatsapp_phone_number_id === msg.recipientPhoneNumberId
    );
  }

  // Fallback to pending confirmation conversation first (so a 1-tap "Confirm"
  // button always links to the exact clinic whose QR the patient just scanned),
  // otherwise fall back to the most recent active conversation for this phone.
  if (!clinic) {
    const senderConvs = db.conversations
      .filter((c) => normalizePhone(c.whatsapp_phone) === normalizedFrom)
      .sort((a, b) => b.last_message_at.localeCompare(a.last_message_at));
    const pendingConv = senderConvs.find((c) => c.status === "pending_clinic_confirm");
    const targetConv = pendingConv ?? senderConvs[0];
    if (targetConv) {
      clinic = db.clinics.find((c) => c.id === targetConv.clinic_id);
    }
  }

  // If sender is brand-new (no QR code & no prior conversation), allow picking
  // an active pilot clinic by replying with its list number ("1", "2", ...).
  const activePilotClinics = [...db.clinics]
    .filter((c) => c.status === "active")
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .slice(0, 10);

  if (!clinic) {
    const trimmedChoice = msg.text.trim();
    if (/^\d+$/.test(trimmedChoice)) {
      const idx = Number(trimmedChoice) - 1;
      if (idx >= 0 && idx < activePilotClinics.length) {
        clinic = activePilotClinics[idx];
        viaQrCode = true; // Triggers clean 1-tap Confirm clinic flow
      }
    }
  }

  if (!clinic) {
    const lines =
      activePilotClinics.length > 0
        ? [
            `Welcome to *${APP_BRAND.name}*!`,
            ``,
            `Please reply with the number of the clinic you want to connect with:`,
            ...activePilotClinics.map(
              (c, i) => `${i + 1}. ${c.name} (${c.city})`
            ),
            ``,
            `Or scan the QR code at your clinic's reception desk.`,
          ]
        : [
            `Welcome to *${APP_BRAND.name}*!`,
            `Please scan the QR code at your clinic's reception desk to get started.`,
          ];

    const fallbackSend = await sendWhatsAppMessageViaAdapter({
      toPhone: normalizedFrom,
      messageType: "text",
      body: lines.join("\n"),
      phoneNumberId: msg.recipientPhoneNumberId,
      forceDemo: msg.isDemo,
    });

    if (!fallbackSend.success) {
      console.error("[whatsapp-webhook] fallback send failed:", fallbackSend.error);
    }

    webhookEvent.processing_status = fallbackSend.success ? "processed" : "failed";
    webhookEvent.error_message = fallbackSend.success
      ? "Unmatched clinic — sent pilot clinic picker."
      : `Unmatched clinic — fallback send failed: ${fallbackSend.error || "unknown error"}`;
    webhookEvent.processed_at = new Date().toISOString();
    commitStore();
    return {
      status: "unmatched_clinic",
      eventKey,
      note: fallbackSend.success
        ? "Unknown sender received active pilot clinic picker list."
        : `Fallback send failed: ${fallbackSend.error || "unknown error"}`,
    };
  }

  const trimmedUpper = msg.text.trim().toUpperCase();
  const isConfirmReply =
    trimmedUpper === "YES" ||
    trimmedUpper.startsWith("YES ") ||
    trimmedUpper.startsWith("CONFIRM");
  const isOptOutReply =
    trimmedUpper === "STOP" ||
    trimmedUpper === "UNSUBSCRIBE" ||
    trimmedUpper === "NOT NOW";

  const { patient, clinicPatient, isNewToClinic } = findOrCreatePatientForClinic({
    clinic,
    phone: normalizedFrom,
    profileName: msg.profileName,
    isDemo: msg.isDemo,
    confirmed: isConfirmReply || !viaQrCode,
  });

  const conversation = findOrCreateConversation(
    clinic.id,
    patient.id,
    normalizedFrom,
    msg.isDemo
  );

  // Store inbound message
  const inboundRecord: MessageRecord = {
    id: generateId(),
    conversation_id: conversation.id,
    clinic_id: clinic.id,
    patient_id: patient.id,
    wa_message_id: msg.waMessageId,
    direction: "inbound",
    sender_type: "patient",
    sender_user_id: null,
    recipient_phone_number_id: msg.recipientPhoneNumberId,
    message_type: msg.messageType,
    template_name: null,
    body: msg.text,
    delivery_status: "received",
    failure_reason: null,
    is_demo: msg.isDemo,
    sent_at: msg.timestampIso || nowIso,
    created_at: nowIso,
    updated_at: nowIso,
  };
  db.messages.push(inboundRecord);

  // Update conversation state
  conversation.last_message_preview = msg.text.slice(0, 120);
  conversation.last_message_at = inboundRecord.sent_at;
  conversation.last_inbound_at = inboundRecord.sent_at;
  conversation.unread_count += 1;
  conversation.status =
    isNewToClinic && viaQrCode && !isConfirmReply
      ? "pending_clinic_confirm"
      : "open";
  conversation.updated_at = nowIso;

  // Handle STOP consent withdrawal
  if (isOptOutReply) {
    const consent = db.patient_consents.find(
      (pc) =>
        pc.clinic_id === clinic!.id &&
        pc.patient_id === patient.id &&
        pc.channel === "whatsapp"
    );
    if (consent) {
      consent.status = "withdrawn";
      consent.withdrawn_at = nowIso;
      consent.updated_at = nowIso;
    }
    recordAuditLog({
      actorUserId: null,
      actorRole: "patient",
      clinicId: clinic.id,
      action: "consent.withdrawn_whatsapp",
      entityType: "patient",
      entityId: patient.id,
      metadata: { channel: "whatsapp", via: "inbound_stop" },
    });
  } else if (isConfirmReply) {
    clinicPatient.onboarding_state = "confirmed";
    clinicPatient.updated_at = nowIso;
    const consent = db.patient_consents.find(
      (pc) =>
        pc.clinic_id === clinic!.id &&
        pc.patient_id === patient.id &&
        pc.channel === "whatsapp"
    );
    if (consent) {
      consent.status = "granted";
      consent.granted_at = nowIso;
      consent.withdrawn_at = null;
      consent.updated_at = nowIso;
    }
    conversation.status = "open";
    conversation.bot_state = { step: "menu", draft: {} };
    // Immediately send the clinic welcome + menu so patients aren't left hanging
    const confirmedBody = [
      `Thank you! Your WhatsApp number is now connected with *${clinic.name}*.`,
      ``,
      buildMainMenuMessage(clinic.name),
    ].join("\n");
    const sentWelcome = await sendWhatsAppMessageViaAdapter({
      toPhone: normalizedFrom,
      messageType: "text",
      body: confirmedBody,
      interactiveButtons: MAIN_MENU_BUTTONS,
      phoneNumberId: clinic.whatsapp_phone_number_id,
      forceDemo: msg.isDemo,
    });
    const wTs = new Date().toISOString();
    db.messages.push({
      id: generateId(),
      conversation_id: conversation.id,
      clinic_id: clinic.id,
      patient_id: patient.id,
      wa_message_id: sentWelcome.waMessageId || null,
      direction: "outbound",
      sender_type: "system",
      sender_user_id: null,
      recipient_phone_number_id: clinic.whatsapp_phone_number_id,
      message_type: "text",
      template_name: null,
      body: confirmedBody,
      delivery_status: sentWelcome.success ? "sent" : "failed",
      failure_reason: sentWelcome.error ?? null,
      is_demo: sentWelcome.isDemo,
      sent_at: wTs,
      created_at: wTs,
      updated_at: wTs,
    });
  }

  // Handle polite "Not now" / STOP acknowledgment during QR onboarding
  if (trimmedUpper === "NOT NOW") {
    const byeBody = `No problem! You will not receive updates from *${clinic.name}*. You can scan the clinic QR code anytime if you change your mind.`;
    await sendWhatsAppMessageViaAdapter({
      toPhone: normalizedFrom,
      messageType: "text",
      body: byeBody,
      phoneNumberId: clinic.whatsapp_phone_number_id,
      forceDemo: msg.isDemo,
    });
  }

  // Send automatic confirmation prompt when a NEW patient scans a clinic QR code
  // or picks a clinic from the "Hi" list. Uses FREE interactive reply buttons
  // inside the open 24-hour customer service window (zero template fee!).
  if (isNewToClinic && viaQrCode && !isConfirmReply && !isOptOutReply) {
    const confirmBody = [
      `*Welcome to ${clinic.name}*`,
      ``,
      `Tap *Confirm* below to connect your WhatsApp number with *${clinic.name}, ${clinic.city}* for:`,
      `• Appointment updates`,
      `• Follow-up visit reminders`,
      `• Clinic timings & help`,
      ``,
      `No app download needed. Reply *STOP* anytime to opt out.`,
    ].join("\n");
    const sent = await sendWhatsAppMessageViaAdapter({
      toPhone: normalizedFrom,
      messageType: "text",
      body: confirmBody,
      interactiveButtons: [
        { id: "confirm", title: "Confirm" },
        { id: "not_now", title: "Not now" },
      ],
      phoneNumberId: clinic.whatsapp_phone_number_id,
      forceDemo: msg.isDemo,
    });
    db.messages.push({
      id: generateId(),
      conversation_id: conversation.id,
      clinic_id: clinic.id,
      patient_id: patient.id,
      wa_message_id: sent.waMessageId || null,
      direction: "outbound",
      sender_type: "system",
      sender_user_id: null,
      recipient_phone_number_id: clinic.whatsapp_phone_number_id,
      message_type: "text",
      template_name: null,
      body: confirmBody,
      delivery_status: sent.success ? "sent" : "failed",
      failure_reason: sent.error ?? null,
      is_demo: sent.isDemo,
      sent_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  } else if (!isOptOutReply && !isConfirmReply) {
    // Run WhatsApp-first patient assistant menu & booking state machine
    const botReply = handlePatientBotInput({
      clinic,
      patient,
      conversation,
      text: msg.text,
    });
    if (botReply) {
      const sent = await sendWhatsAppMessageViaAdapter({
        toPhone: normalizedFrom,
        messageType: "text",
        body: botReply.replyText,
        interactiveButtons: botReply.interactiveButtons,
        interactiveList: botReply.interactiveList,
        interactiveFlow: botReply.interactiveFlow,
        phoneNumberId: clinic.whatsapp_phone_number_id,
        forceDemo: msg.isDemo,
      });
      const ts = new Date().toISOString();
      db.messages.push({
        id: generateId(),
        conversation_id: conversation.id,
        clinic_id: clinic.id,
        patient_id: patient.id,
        wa_message_id: sent.waMessageId || null,
        direction: "outbound",
        sender_type: "system",
        sender_user_id: null,
        recipient_phone_number_id: clinic.whatsapp_phone_number_id,
        message_type:
          botReply.interactiveButtons?.length ||
          botReply.interactiveList ||
          botReply.interactiveFlow
            ? "interactive"
            : "text",
        template_name: botReply.templateName ?? null,
        body: botReply.replyText,
        delivery_status: sent.success ? "sent" : "failed",
        failure_reason: sent.error ?? null,
        is_demo: sent.isDemo,
        sent_at: ts,
        created_at: ts,
        updated_at: ts,
      });
      conversation.last_message_preview = botReply.replyText.slice(0, 120);
      conversation.last_message_at = ts;
    }
  }

  // Notification for clinic inbox
  db.notifications.unshift({
    id: generateId(),
    clinic_id: clinic.id,
    user_id: null,
    title: msg.isDemo ? "[DEMO] New WhatsApp message" : "New WhatsApp message",
    body: `${patient.full_name}: ${msg.text.slice(0, 80)}`,
    category: "whatsapp",
    is_read: false,
    link_url: `/dashboard/inbox?conversation=${conversation.id}`,
    created_at: nowIso,
  });

  webhookEvent.processing_status = "processed";
  webhookEvent.processed_at = new Date().toISOString();
  commitStore();

  emitInboxEvent({
    type: "message_created",
    clinicId: clinic.id,
    conversationId: conversation.id,
    timestamp: nowIso,
  });

  return {
    status: "processed",
    eventKey,
    clinicId: clinic.id,
    conversationId: conversation.id,
    messageId: inboundRecord.id,
  };
}

export function processStatusUpdate(
  update: NormalizedStatusUpdate,
  meta: { signatureValid: boolean; rawPayload: Record<string, unknown> }
): WebhookProcessResult {
  const db = getStore();
  const eventKey = `status:${update.waMessageId}:${update.status}`;

  if (db.webhook_events.some((e) => e.event_key === eventKey)) {
    return { status: "duplicate", eventKey };
  }

  const nowIso = new Date().toISOString();
  db.webhook_events.unshift({
    id: generateId(),
    provider: update.isDemo ? "demo_simulator" : "meta_whatsapp",
    event_key: eventKey,
    event_type: "statuses",
    signature_valid: meta.signatureValid,
    payload_redacted: redactPayload(meta.rawPayload),
    processing_status: "processed",
    error_message: null,
    received_at: nowIso,
    processed_at: nowIso,
  });

  const msg = db.messages.find((m) => m.wa_message_id === update.waMessageId);
  if (!msg) {
    commitStore();
    return { status: "ignored", eventKey, note: "Referenced message ID not found." };
  }

  // Handle out-of-order deliveries: never downgrade read -> delivered -> sent
  if (
    update.status === "failed" ||
    STATUS_RANK[update.status] >= STATUS_RANK[msg.delivery_status]
  ) {
    msg.delivery_status = update.status;
    msg.failure_reason = update.failureReason ?? null;
    msg.updated_at = nowIso;
    commitStore();
    emitInboxEvent({
      type: "message_status_updated",
      clinicId: msg.clinic_id,
      conversationId: msg.conversation_id,
      timestamp: nowIso,
    });
  } else {
    commitStore();
  }

  return {
    status: "processed",
    eventKey,
    clinicId: msg.clinic_id,
    conversationId: msg.conversation_id,
    messageId: msg.id,
  };
}

export async function sendClinicWhatsAppMessage(input: {
  clinicId: string;
  conversationId?: string;
  patientId?: string;
  senderUserId: string;
  senderRole: string;
  messageType: "text" | "template";
  body: string;
  templateName?: string;
  templateParams?: string[];
  forceDemo?: boolean;
}) {
  const db = getStore();
  const clinic = db.clinics.find((c) => c.id === input.clinicId);
  if (!clinic) throw new Error("Clinic not found.");

  let conversation: ConversationRecord | undefined;
  if (input.conversationId) {
    conversation = db.conversations.find((c) => c.id === input.conversationId);
    if (!conversation || conversation.clinic_id !== input.clinicId) {
      throw new Error("Conversation not found in this clinic.");
    }
  } else if (input.patientId) {
    const patient = db.patients.find((p) => p.id === input.patientId);
    if (!patient) throw new Error("Patient not found.");
    const link = db.clinic_patients.find(
      (cp) => cp.clinic_id === input.clinicId && cp.patient_id === input.patientId
    );
    if (!link) throw new Error("Patient is not linked to this clinic.");
    conversation = findOrCreateConversation(
      input.clinicId,
      patient.id,
      patient.phone,
      Boolean(input.forceDemo || clinic.is_demo)
    );
  } else {
    throw new Error("Either conversationId or patientId is required.");
  }

  // Enforce patient consent
  const consent = db.patient_consents.find(
    (pc) =>
      pc.clinic_id === input.clinicId &&
      pc.patient_id === conversation!.patient_id &&
      pc.channel === "whatsapp"
  );
  if (consent && consent.status === "withdrawn") {
    throw new Error(
      "Cannot send WhatsApp message: patient has withdrawn WhatsApp communication consent."
    );
  }

  // Enforce Meta 24-hour customer service window
  const withinWindow = isWithin24Hours(conversation.last_inbound_at);
  if (input.messageType === "text" && !withinWindow) {
    throw new Error(
      "Outside Meta's 24-hour customer service window. Please send an approved template message instead."
    );
  }

  const sendResult = await sendWhatsAppMessageViaAdapter({
    toPhone: conversation.whatsapp_phone,
    messageType: input.messageType,
    body: input.body,
    templateName: input.templateName,
    templateParams: input.templateParams,
    phoneNumberId: clinic.whatsapp_phone_number_id,
    forceDemo: input.forceDemo,
  });

  const nowIso = new Date().toISOString();
  const messageRecord: MessageRecord = {
    id: generateId(),
    conversation_id: conversation.id,
    clinic_id: input.clinicId,
    patient_id: conversation.patient_id,
    wa_message_id: sendResult.waMessageId || null,
    direction: "outbound",
    sender_type: sendResult.isDemo ? "demo" : "staff",
    sender_user_id: input.senderUserId,
    recipient_phone_number_id: clinic.whatsapp_phone_number_id,
    message_type: input.messageType,
    template_name: input.templateName ?? null,
    body: input.body,
    delivery_status: sendResult.success ? "sent" : "failed",
    failure_reason: sendResult.error ?? null,
    is_demo: sendResult.isDemo,
    sent_at: nowIso,
    created_at: nowIso,
    updated_at: nowIso,
  };
  db.messages.push(messageRecord);

  conversation.last_message_preview = input.body.slice(0, 120);
  conversation.last_message_at = nowIso;
  conversation.unread_count = 0;
  conversation.updated_at = nowIso;

  recordAuditLog({
    actorUserId: input.senderUserId,
    actorRole: input.senderRole,
    clinicId: input.clinicId,
    action: "whatsapp.message_sent",
    entityType: "message",
    entityId: messageRecord.id,
    metadata: {
      messageType: input.messageType,
      templateName: input.templateName ?? null,
      provider: sendResult.provider,
      isDemo: sendResult.isDemo,
      success: sendResult.success,
    },
  });

  commitStore();
  emitInboxEvent({
    type: "message_created",
    clinicId: input.clinicId,
    conversationId: conversation.id,
    timestamp: nowIso,
  });

  return { message: messageRecord, conversation, provider: sendResult.provider };
}
