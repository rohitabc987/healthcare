import { NextResponse } from "next/server";
import { safeEqualString, verifyMetaWebhookSignature } from "@/lib/auth/crypto";
import { getServerConfig } from "@/lib/env";
import { getFirebaseAdminDb } from "@/lib/firebase/admin";
import { flushPilotDb, hydratePilotDb } from "@/lib/repositories";
import { chunkForInQuery, setScopedCollection } from "@/lib/repositories/firestore-sync";
import { normalizePhone } from "@/lib/utils";
import {
  processInboundWhatsAppMessage,
  processStatusUpdate,
} from "@/lib/services/whatsapp";

const WEBHOOK_COLLECTIONS = [
  "clinics",
  "doctors",
  "patients",
  "clinic_patients",
  "patient_consents",
  "conversations",
  "messages",
  "webhook_events",
  "appointments",
  "callback_requests",
  "followups",
  "patient_portal_tokens",
  "notifications",
  "audit_logs",
] as const;

/**
 * GET /api/whatsapp/webhook
 * Official Meta webhook subscription verification endpoint.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  const { metaVerifyToken } = getServerConfig();

  if (!metaVerifyToken) {
    return NextResponse.json(
      { error: "META_VERIFY_TOKEN is not configured on the server." },
      { status: 503 }
    );
  }

  if (mode === "subscribe" && token && safeEqualString(token, metaVerifyToken)) {
    return new NextResponse(challenge ?? "", {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  return NextResponse.json({ error: "Webhook verification failed." }, { status: 403 });
}

interface MetaWebhookPayload {
  object?: string;
  entry?: Array<{
    id?: string;
    changes?: Array<{
      field?: string;
      value?: {
        metadata?: { phone_number_id?: string };
        contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
        messages?: Array<{
          id?: string;
          from?: string;
          timestamp?: string;
          type?: string;
          text?: { body?: string };
          /** Quick Reply tap on an approved Meta WhatsApp template message */
          button?: { text?: string; payload?: string };
          interactive?: {
            button_reply?: { title?: string };
            list_reply?: { title?: string };
            /** Response returned when a patient submits a WhatsApp Flow (e.g. DatePicker). */
            nfm_reply?: { response_json?: string; name?: string; body?: string };
          };
        }>;
        statuses?: Array<{
          id?: string;
          status?: string;
          timestamp?: string;
          errors?: Array<{ title?: string; message?: string }>;
        }>;
      };
    }>;
  }>;
}

/**
 * POST /api/whatsapp/webhook
 * Receives official Meta WhatsApp Cloud API inbound messages and delivery statuses.
 * Validates X-Hub-Signature-256 against the raw body and processes idempotently.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-hub-signature-256");
  const cfg = getServerConfig();

  if (!cfg.metaAppSecret) {
    return NextResponse.json(
      { error: "META_APP_SECRET is not configured on the server." },
      { status: 503 }
    );
  }

  const signatureValid = verifyMetaWebhookSignature(
    rawBody,
    signature,
    cfg.metaAppSecret
  );
  if (!signatureValid) {
    return NextResponse.json(
      { error: "Invalid X-Hub-Signature-256 webhook signature." },
      { status: 401 }
    );
  }

  let payload: MetaWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as MetaWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const eventKeys: string[] = [];
  const statusWaMessageIds: string[] = [];
  const senderPhones: string[] = [];
  let hasInboundMessages = false;

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const val = change.value;
      if (!val) continue;
      for (const m of val.messages ?? []) {
        if (!m.id || !m.from) continue;
        hasInboundMessages = true;
        eventKeys.push(`msg:${m.id}`);
        senderPhones.push(normalizePhone(m.from));
      }
      for (const st of val.statuses ?? []) {
        if (!st.id || !st.status) continue;
        if (!["sent", "delivered", "read", "failed"].includes(st.status)) continue;
        eventKeys.push(`status:${st.id}:${st.status}`);
        statusWaMessageIds.push(st.id);
      }
    }
  }

  let flushCollections: Array<(typeof WEBHOOK_COLLECTIONS)[number]> = [...WEBHOOK_COLLECTIONS];

  if (cfg.appMode === "production") {
    const fsDb = getFirebaseAdminDb();

    // Load ONLY deduplication records matching incoming event keys
    const webhookEventRows: Array<Record<string, unknown>> = [];
    for (const chunk of chunkForInQuery([...new Set(eventKeys)])) {
      const snap = await fsDb.collection("webhook_events").where("event_key", "in", chunk).get();
      for (const d of snap.docs) webhookEventRows.push({ ...d.data(), id: d.id });
    }
    setScopedCollection("webhook_events", webhookEventRows);

    if (!hasInboundMessages) {
      // Fast status-only path (sent / delivered / read): ~2 reads total!
      const msgRows: Array<Record<string, unknown>> = [];
      for (const chunk of chunkForInQuery([...new Set(statusWaMessageIds)])) {
        const snap = await fsDb.collection("messages").where("wa_message_id", "in", chunk).get();
        for (const d of snap.docs) msgRows.push({ ...d.data(), id: d.id });
      }
      setScopedCollection("messages", msgRows);
      flushCollections = ["webhook_events", "messages"];
    } else {
      // Inbound message path: load ONLY active clinics + this sender's records!
      const uniquePhones = [...new Set(senderPhones)];
      const [activeClinicsSnap] = await Promise.all([
        fsDb.collection("clinics").where("status", "==", "active").get(),
      ]);
      const activeClinics = activeClinicsSnap.docs.map((d) => ({ ...d.data(), id: d.id }));
      const activeClinicIds = activeClinics.map((c) => String(c.id));

      const patientRows: Array<Record<string, unknown>> = [];
      for (const chunk of chunkForInQuery(uniquePhones)) {
        const snap = await fsDb.collection("patients").where("phone", "in", chunk).get();
        for (const d of snap.docs) patientRows.push({ ...d.data(), id: d.id });
      }
      const patientIds = patientRows.map((p) => String(p.id));

      const loadByPatientIds = async (colName: string) => {
        const rows: Array<Record<string, unknown>> = [];
        for (const chunk of chunkForInQuery(patientIds)) {
          const snap = await fsDb.collection(colName).where("patient_id", "in", chunk).get();
          for (const d of snap.docs) rows.push({ ...d.data(), id: d.id });
        }
        return rows;
      };

      const statusMsgRows: Array<Record<string, unknown>> = [];
      for (const chunk of chunkForInQuery([...new Set(statusWaMessageIds)])) {
        const snap = await fsDb.collection("messages").where("wa_message_id", "in", chunk).get();
        for (const d of snap.docs) statusMsgRows.push({ ...d.data(), id: d.id });
      }

      const [
        linkRows,
        consentRows,
        convRows,
        apptRows,
        followupRows,
        callbackRows,
      ] = await Promise.all([
        loadByPatientIds("clinic_patients"),
        loadByPatientIds("patient_consents"),
        loadByPatientIds("conversations"),
        loadByPatientIds("appointments"),
        loadByPatientIds("followups"),
        loadByPatientIds("callback_requests"),
      ]);

      const doctorRows: Array<Record<string, unknown>> = [];
      for (const chunk of chunkForInQuery(activeClinicIds)) {
        const snap = await fsDb.collection("doctors").where("clinic_id", "in", chunk).get();
        for (const d of snap.docs) doctorRows.push({ ...d.data(), id: d.id });
      }

      setScopedCollection("clinics", activeClinics);
      setScopedCollection("doctors", doctorRows);
      setScopedCollection("patients", patientRows);
      setScopedCollection("clinic_patients", linkRows);
      setScopedCollection("patient_consents", consentRows);
      setScopedCollection("conversations", convRows);
      setScopedCollection("messages", statusMsgRows);
      setScopedCollection("appointments", apptRows);
      setScopedCollection("followups", followupRows);
      setScopedCollection("callback_requests", callbackRows);
      setScopedCollection("patient_portal_tokens", []);
      setScopedCollection("notifications", []);
      setScopedCollection("audit_logs", []);
    }
  } else {
    await hydratePilotDb([...WEBHOOK_COLLECTIONS]);
  }
  const results: Array<Record<string, unknown>> = [];

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const val = change.value;
      if (!val) continue;
      const phoneNumberId = val.metadata?.phone_number_id ?? null;

      // Inbound messages
      for (const message of val.messages ?? []) {
        if (!message.id || !message.from) continue;
        const contact = val.contacts?.find((c) => c.wa_id === message.from);
        let flowDateText: string | undefined;
        const nfmJson = message.interactive?.nfm_reply?.response_json;
        if (nfmJson) {
          try {
            const parsedFlow = JSON.parse(nfmJson) as { visit_date?: string | number };
            if (parsedFlow.visit_date !== undefined && parsedFlow.visit_date !== null) {
              const rawVal = String(parsedFlow.visit_date).trim();
              if (/^\d{4}-\d{2}-\d{2}$/.test(rawVal)) {
                flowDateText = rawVal;
              } else if (/^\d{10,15}$/.test(rawVal)) {
                // Meta DatePicker returns epoch milliseconds (Convert to IST date string)
                const ms = rawVal.length <= 10 ? Number(rawVal) * 1000 : Number(rawVal);
                flowDateText = new Date(ms + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
              }
            }
          } catch {
            // Leave undefined so fallback message text is used
          }
        }
        const bodyText =
          flowDateText ??
          message.text?.body ??
          message.button?.text ??
          message.button?.payload ??
          message.interactive?.button_reply?.title ??
          message.interactive?.list_reply?.title ??
          `[${message.type ?? "message"} received]`;

        const tsMs = message.timestamp ? Number(message.timestamp) * 1000 : Date.now();
        const res = await processInboundWhatsAppMessage(
          {
            waMessageId: message.id,
            fromPhone: message.from,
            recipientPhoneNumberId: phoneNumberId,
            text: bodyText,
            messageType:
              message.type === "interactive" || message.type === "button"
                ? "interactive"
                : message.type === "image"
                ? "image"
                : message.type === "document"
                ? "document"
                : "text",
            timestampIso: new Date(tsMs).toISOString(),
            profileName: contact?.profile?.name,
            isDemo: false,
          },
          { signatureValid: true, rawPayload: payload as Record<string, unknown> }
        );
        results.push({ type: "message", ...res });
      }

      // Delivery / read / failure statuses
      for (const st of val.statuses ?? []) {
        if (!st.id || !st.status) continue;
        if (!["sent", "delivered", "read", "failed"].includes(st.status)) continue;
        const tsMs = st.timestamp ? Number(st.timestamp) * 1000 : Date.now();
        const failureReason = st.errors?.[0]?.message || st.errors?.[0]?.title || null;
        const res = processStatusUpdate(
          {
            waMessageId: st.id,
            status: st.status as "sent" | "delivered" | "read" | "failed",
            timestampIso: new Date(tsMs).toISOString(),
            failureReason,
            isDemo: false,
          },
          { signatureValid: true, rawPayload: payload as Record<string, unknown> }
        );
        results.push({ type: "status", ...res });
      }
    }
  }

  await flushPilotDb(flushCollections);
  // Always return 200 promptly once accepted & processed idempotently
  return NextResponse.json({ received: true, results }, { status: 200 });
}
