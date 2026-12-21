import { generateId } from "@/lib/auth/crypto";
import { getServerConfig } from "@/lib/env";

export interface OutboundSendRequest {
  toPhone: string;
  messageType: "text" | "template";
  body: string;
  templateName?: string;
  templateLanguage?: string;
  templateParams?: string[];
  phoneNumberId?: string | null;
  forceDemo?: boolean;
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

  const payload =
    req.messageType === "template" && req.templateName
      ? {
          messaging_product: "whatsapp",
          to: req.toPhone.replace(/\D/g, ""),
          type: "template",
          template: {
            name: req.templateName,
            language: { code: req.templateLanguage || "en" },
            components: req.templateParams?.length
              ? [
                  {
                    type: "body",
                    parameters: req.templateParams.map((text) => ({
                      type: "text",
                      text,
                    })),
                  },
                ]
              : [],
          },
        }
      : {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: req.toPhone.replace(/\D/g, ""),
          type: "text",
          text: { preview_url: false, body: req.body },
        };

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
