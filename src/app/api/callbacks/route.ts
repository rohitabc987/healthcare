import { NextResponse } from "next/server";
import { z } from "zod";
import {
  assertClinicOwnership,
  assertRole,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
import { commitStore, flushPilotDb, getStore, hydratePilotDb } from "@/lib/repositories";

export async function GET() {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);
    await hydratePilotDb(["callback_requests", "patients"]);
    const db = getStore();
    const callbacks = (db.callback_requests || [])
      .filter((cb) => cb.clinic_id === clinicId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((cb) => ({
        ...cb,
        patient_name: db.patients.find((p) => p.id === cb.patient_id)?.full_name ?? "Patient",
        patient_phone: db.patients.find((p) => p.id === cb.patient_id)?.phone ?? "",
      }));
    return NextResponse.json({ callbacks });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["pending", "completed", "cancelled"]),
});

export async function PATCH(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const parsed = patchSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    await hydratePilotDb(["callback_requests", "patients"]);
    const db = getStore();
    const cb = (db.callback_requests || []).find((r) => r.id === parsed.data.id);
    if (!cb) {
      return NextResponse.json({ error: "Callback request not found." }, { status: 404 });
    }
    assertClinicOwnership(session, cb.clinic_id);
    cb.status = parsed.data.status;
    cb.updated_at = new Date().toISOString();
    commitStore();
    await flushPilotDb(["callback_requests"]);
    return NextResponse.json({ callback: cb });
  } catch (err) {
    return handleApiError(err);
  }
}
