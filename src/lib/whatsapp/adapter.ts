import { generateId } from "@/lib/auth/crypto";
import { getServerConfig } from "@/lib/env";

export interface OutboundSendRequest {
  toPhone: string;
  messageType: "text" | "template";
  body: string;
  templateName?: string;
  templateLanguage?: string;
  templateParams?: string[];
  /** Set true for Meta AUTHENTICATION OTP templates (adds required Copy Code button component). */
  isAuthenticationTemplate?: boolean;
  /** Optional free-form WhatsApp interactive reply buttons (max 3, inside 24h window only). */
  interactiveButtons?: Array<{ id: string; title: string }>;
  /** Optional free-form WhatsApp interactive list menu / dropdown (max 10 rows, inside 24h window only). */
  interactiveList?: {
    buttonText: string;
    sectionTitle: string;
    rows: Array<{ id: string; title: string; description?: string }>;
  };
  /** Optional WhatsApp Flows message (e.g. native DatePicker / CalendarPicker popup, inside 24h window). */
  interactiveFlow?: {
    flowId: string;
    ctaText: string;
    screenId: string;
    flowToken?: string;
    data?: Record<string, unknown>;
  };
  phoneNumberId?: string | null;
  forceDemo?: boolean;
}

/**
 * Pure helper to construct the official Meta WhatsApp Cloud API message payload.
 * For AUTHENTICATION templates, Meta requires both the body param and the URL/copy-code button param.
 */
export function buildWhatsAppMessagePayload(req: OutboundSendRequest): Record<string, unknown> {
  const to = req.toPhone.replace(/\D/g, "");
  if (req.messageType === "template" && req.templateName) {
    const components: Array<Record<string, unknown>> = [];
    if (req.templateParams?.length) {
      components.push({
        type: "body",
        parameters: req.templateParams.map((text) => ({ type: "text", text })),
      });
      if (req.isAuthenticationTemplate) {
        components.push({
          type: "button",
          sub_type: "url",
          index: "0",
          parameters: [{ type: "text", text: req.templateParams[0] }],
        });
      }
    }
    return {
      messaging_product: "whatsapp",
      to,
      type: "template",
      template: {
        name: req.templateName,
        language: { code: req.templateLanguage || "en" },
        components,
      },
    };
  }

  if (req.interactiveFlow && req.interactiveFlow.flowId) {
    return {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "interactive",
      interactive: {
        type: "flow",
        body: { text: req.body },
        action: {
          name: "flow",
          parameters: {
            flow_message_version: "3",
            flow_token: req.interactiveFlow.flowToken || `nivrog_${Date.now()}`,
            flow_id: req.interactiveFlow.flowId,
            flow_cta: req.interactiveFlow.ctaText.slice(0, 20),
            flow_action: "navigate",
            flow_action_payload: {
              screen: req.interactiveFlow.screenId,
              ...(req.interactiveFlow.data
                ? { data: req.interactiveFlow.data }
                : {}),
            },
          },
        },
      },
    };
  }

  if (req.interactiveList && req.interactiveList.rows.length > 0) {
    return {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "interactive",
      interactive: {
        type: "list",
        body: { text: req.body },
        action: {
          button: req.interactiveList.buttonText.slice(0, 20),
          sections: [
            {
              title: req.interactiveList.sectionTitle.slice(0, 24),
              rows: req.interactiveList.rows.slice(0, 10).map((r) => ({
                id: r.id.slice(0, 200),
                title: r.title.slice(0, 24),
                ...(r.description ? { description: r.description.slice(0, 72) } : {}),
              })),
            },
          ],
        },
      },
    };
  }

  if (req.interactiveButtons && req.interactiveButtons.length > 0) {
    return {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "interactive",
      interactive: {
        type: "button",
        body: { text: req.body },
        action: {
          buttons: req.interactiveButtons.slice(0, 3).map((b) => ({
            type: "reply",
            reply: { id: b.id, title: b.title.slice(0, 20) },
          })),
        },
      },
    };
  }

  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to,
    type: "text",
    text: { preview_url: false, body: req.body },
  };
}

export interface OutboundSendResult {
  success: boolean;
  waMessageId: string;
  provider: "meta_cloud_api" | "demo_simulator";
  status: "sent" | "failed";
  isDemo: boolean;
  error?: string;
}

/**
 * Official Meta WhatsApp Business Cloud API adapter + clearly labelled Demo Simulator.
 * Never uses unofficial WhatsApp automation libraries or web scraping.
 */
export async function sendWhatsAppMessageViaAdapter(
  req: OutboundSendRequest
): Promise<OutboundSendResult> {
  const cfg = getServerConfig();
  const useDemo = req.forceDemo || cfg.whatsappMode === "demo";

  if (useDemo) {
    return {
      success: true,
      waMessageId: `wamid.DEMO_${generateId().slice(0, 12).toUpperCase()}`,
      provider: "demo_simulator",
      status: "sent",
      isDemo: true,
    };
  }

  const phoneNumberId = req.phoneNumberId || cfg.whatsappPhoneNumberId;
  if (!phoneNumberId || !cfg.whatsappAccessToken) {
    return {
      success: false,
      waMessageId: "",
      provider: "meta_cloud_api",
      status: "failed",
      isDemo: false,
      error: "Meta WhatsApp Cloud API credentials are missing on the server.",
    };
  }

  const endpoint = `https://graph.facebook.com/${cfg.whatsappGraphApiVersion}/${phoneNumberId}/messages`;

  const payload = buildWhatsAppMessagePayload(req);

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.whatsappAccessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const json = (await res.json()) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      return {
        success: false,
        waMessageId: "",
        provider: "meta_cloud_api",
        status: "failed",
        isDemo: false,
        error: json.error?.message || `Meta API returned HTTP ${res.status}`,
      };
    }

    return {
      success: true,
      waMessageId: json.messages?.[0]?.id || `wamid.${generateId()}`,
      provider: "meta_cloud_api",
      status: "sent",
      isDemo: false,
    };
  } catch (error) {
    return {
      success: false,
      waMessageId: "",
      provider: "meta_cloud_api",
      status: "failed",
      isDemo: false,
      error: error instanceof Error ? error.message : "Network error calling Meta API",
    };
  }
}
