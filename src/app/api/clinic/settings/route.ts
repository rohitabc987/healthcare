import { NextResponse } from "next/server";
import { z } from "zod";
import {
  assertRole,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
import { commitStore, flushPilotDb, getStore, hydratePilotDb } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";

const patchSchema = z.object({
  name: z.string().min(3).max(120).optional(),
  city: z.string().min(2).max(60).optional(),
  state: z.string().min(2).max(60).optional(),
  address: z.string().min(5).max(240).optional(),
  phone: z.string().min(8).max(20).optional(),
  specialization: z.string().min(2).max(100).optional(),
  reminder_hours_before: z.number().int().min(1).max(168).optional(),
  slot_duration_minutes: z.number().int().min(5).max(120).optional(),
  allow_overlapping_appointments: z.boolean().optional(),
  whatsapp_phone_number_id: z.string().max(64).nullable().optional(),
});

export async function GET() {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);
    await hydratePilotDb(["clinics", "clinic_subscriptions", "subscription_plans"]);
    const db = getStore();
    const clinic = db.clinics.find((c) => c.id === clinicId);
    if (!clinic) {
      return NextResponse.json({ error: "Clinic not found." }, { status: 404 });
    }
    const sub = db.clinic_subscriptions.find((s) => s.clinic_id === clinicId);
    const plan = sub
      ? db.subscription_plans.find((p) => p.id === sub.plan_id)
      : null;
    return NextResponse.json({ clinic, subscription: sub ?? null, plan: plan ?? null });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "super_admin"]);
    const clinicId = requireClinicContext(session);

    const parsed = patchSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid clinic settings.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    await hydratePilotDb(["clinics", "clinic_subscriptions", "subscription_plans"]);
    const db = getStore();
    const clinic = db.clinics.find((c) => c.id === clinicId);
    if (!clinic) {
      return NextResponse.json({ error: "Clinic not found." }, { status: 404 });
    }

    Object.assign(clinic, parsed.data, { updated_at: new Date().toISOString() });
    commitStore();
    await flushPilotDb(["clinics"]);

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId,
      action: "clinic.settings_updated",
      entityType: "clinic",
      entityId: clinicId,
      metadata: { fields: Object.keys(parsed.data) },
    });

    return NextResponse.json({ clinic });
  } catch (err) {
    return handleApiError(err);
  }
}
