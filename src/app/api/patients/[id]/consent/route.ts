import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId } from "@/lib/auth/crypto";
import {
  assertRole,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
import { APP_BRAND } from "@/lib/constants";
import { commitStore, flushPilotDb, getStore, hydratePilotDb } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";

const schema = z.object({
  channel: z.enum(["whatsapp", "sms", "email", "data_processing"]).default("whatsapp"),
  status: z.enum(["granted", "withdrawn"]),
  source: z.string().max(80).default("staff_recorded"),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);
    const { id } = await params;

    await hydratePilotDb(["clinic_patients", "patient_consents"]);
    const db = getStore();
    const link = db.clinic_patients.find(
      (cp) => cp.clinic_id === clinicId && cp.patient_id === id
    );
    if (!link) {
      return NextResponse.json(
        { error: "Patient not found in your clinic." },
        { status: 404 }
      );
    }

    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid consent payload." }, { status: 400 });
    }

    const nowIso = new Date().toISOString();
    let consent = db.patient_consents.find(
      (pc) =>
        pc.clinic_id === clinicId &&
        pc.patient_id === id &&
        pc.channel === parsed.data.channel
    );

    if (!consent) {
      consent = {
        id: generateId(),
        clinic_id: clinicId,
        patient_id: id,
        channel: parsed.data.channel,
        status: parsed.data.status,
        consent_version: APP_BRAND.consentVersion,
        source: parsed.data.source,
        granted_at: parsed.data.status === "granted" ? nowIso : null,
        withdrawn_at: parsed.data.status === "withdrawn" ? nowIso : null,
        updated_at: nowIso,
      };
      db.patient_consents.push(consent);
    } else {
      consent.status = parsed.data.status;
      consent.source = parsed.data.source;
      if (parsed.data.status === "granted") {
        consent.granted_at = nowIso;
        consent.withdrawn_at = null;
      } else {
        consent.withdrawn_at = nowIso;
      }
      consent.updated_at = nowIso;
    }

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId,
      action:
        parsed.data.status === "withdrawn"
          ? "consent.withdrawn"
          : "consent.granted",
      entityType: "patient_consent",
      entityId: consent.id,
      metadata: { patientId: id, channel: parsed.data.channel },
    });

    commitStore();
    await flushPilotDb(["patient_consents", "audit_logs"]);
    return NextResponse.json({ consent });
  } catch (err) {
    return handleApiError(err);
  }
}
