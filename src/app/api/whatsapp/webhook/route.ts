import { NextResponse } from "next/server";
import { safeEqualString, verifyMetaWebhookSignature } from "@/lib/auth/crypto";
import { getServerConfig } from "@/lib/env";
import { flushPilotDb, hydratePilotDb } from "@/lib/repositories";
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

  await hydratePilotDb([...WEBHOOK_COLLECTIONS]);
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
        const bodyText =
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

  await flushPilotDb([...WEBHOOK_COLLECTIONS]);
  // Always return 200 promptly once accepted & processed idempotently
  return NextResponse.json({ received: true, results }, { status: 200 });
}
