import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId } from "@/lib/auth/crypto";
import {
  assertRole,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
import { isWhatsAppDemoMode } from "@/lib/env";
import { getStore } from "@/lib/repositories";
import {
  processInboundWhatsAppMessage,
  processStatusUpdate,
} from "@/lib/services/whatsapp";

const simulateInboundSchema = z.object({
  mode: z.literal("inbound").default("inbound"),
  fromPhone: z.string().min(10).max(20),
  profileName: z.string().min(1).max(80).optional(),
  text: z.string().min(1).max(1000),
  waMessageId: z.string().optional(),
  useClinicCode: z.boolean().optional(),
});

const simulateStatusSchema = z.object({
  mode: z.literal("status"),
  waMessageId: z.string().min(3),
  status: z.enum(["sent", "delivered", "read", "failed"]),
  failureReason: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);

    if (!isWhatsAppDemoMode()) {
      return NextResponse.json(
        {
          error:
            "WhatsApp simulation is disabled in PRODUCTION MODE. Real Meta webhook events are required.",
        },
        { status: 403 }
      );
    }

    const raw = await request.json();
    const db = getStore();
    const clinic = db.clinics.find((c) => c.id === clinicId);
    if (!clinic) {
      return NextResponse.json({ error: "Clinic not found." }, { status: 404 });
    }

    if (raw?.mode === "status") {
      const parsed = simulateStatusSchema.safeParse(raw);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid status payload." }, { status: 400 });
      }
      const res = processStatusUpdate(
        {
          waMessageId: parsed.data.waMessageId,
          status: parsed.data.status,
          timestampIso: new Date().toISOString(),
          failureReason: parsed.data.failureReason ?? null,
          isDemo: true,
        },
        { signatureValid: true, rawPayload: { demo: true, status: parsed.data.status } }
      );
      return NextResponse.json({ demo: true, result: res });
    }

    const parsed = simulateInboundSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid simulation payload.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const res = await processInboundWhatsAppMessage(
      {
        waMessageId:
          parsed.data.waMessageId || `wamid.DEMO_IN_${generateId().slice(0, 10)}`,
        fromPhone: parsed.data.fromPhone,
        recipientPhoneNumberId: clinic.whatsapp_phone_number_id || "demo-phone-id",
        text: parsed.data.text,
        messageType: "text",
        timestampIso: new Date().toISOString(),
        profileName: parsed.data.profileName,
        isDemo: true,
        explicitClinicCode: parsed.data.useClinicCode ? clinic.clinic_code : undefined,
      },
      { signatureValid: true, rawPayload: { demo: true, clinicCode: clinic.clinic_code } }
    );

    return NextResponse.json({ demo: true, result: res });
  } catch (err) {
    return handleApiError(err);
  }
}
