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
