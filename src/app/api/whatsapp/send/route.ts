import { NextResponse } from "next/server";
import { z } from "zod";
import {
  assertRole,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
import { WHATSAPP_TEMPLATES } from "@/lib/constants";
import { flushPilotDb, hydratePilotDb } from "@/lib/repositories";
import { sendClinicWhatsAppMessage } from "@/lib/services/whatsapp";

const sendSchema = z.object({
  conversationId: z.string().optional(),
  patientId: z.string().optional(),
  messageType: z.enum(["text", "template"]).default("text"),
  body: z.string().min(1).max(2000),
  templateName: z.string().optional(),
  templateParams: z.array(z.string()).optional(),
});

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);

    const parsed = sendSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid message payload.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (
      parsed.data.messageType === "template" &&
      parsed.data.templateName &&
      !WHATSAPP_TEMPLATES.some((t) => t.name === parsed.data.templateName)
    ) {
      return NextResponse.json(
        { error: "Template name is not in the approved template catalog." },
        { status: 400 }
      );
    }

    await hydratePilotDb([
      "clinics",
      "patients",
      "clinic_patients",
      "patient_consents",
      "conversations",
      "messages",
      "audit_logs",
    ]);
    const result = await sendClinicWhatsAppMessage({
      clinicId,
      conversationId: parsed.data.conversationId,
      patientId: parsed.data.patientId,
      senderUserId: session.userId,
      senderRole: session.role,
      messageType: parsed.data.messageType,
      body: parsed.data.body.trim(),
      templateName: parsed.data.templateName,
      templateParams: parsed.data.templateParams,
    });

    await flushPilotDb(["conversations", "messages", "audit_logs"]);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
