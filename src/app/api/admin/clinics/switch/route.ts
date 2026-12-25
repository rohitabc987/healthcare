import { NextResponse } from "next/server";
import { z } from "zod";
import { assertRole, handleApiError, requireSession } from "@/lib/auth/guards";
import { attachSessionCookie, buildSessionPayload } from "@/lib/auth/session";
import { commitStore, flushPilotDb, getStore, hydratePilotDb } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";

const switchSchema = z.object({
  clinicId: z.string().min(1).nullable(),
});

/**
 * POST /api/admin/clinics/switch
 * Super Admin ONLY: switches the signed session cookie into a specific clinic
 * workspace (to inspect/troubleshoot /dashboard) or exits back to /admin (null).
 * Preserves role="super_admin" and records every enter/exit in audit_logs.
 */
export async function POST(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["super_admin"]);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const parsed = switchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid clinicId." }, { status: 400 });
    }

    await hydratePilotDb(["clinics", "audit_logs"]);
    const db = getStore();

    if (parsed.data.clinicId === null) {
      const previousClinicId = session.clinicId;
      const nextPayload = buildSessionPayload({
        userId: session.userId,
        email: session.email,
        fullName: session.fullName,
        role: "super_admin",
        clinicId: null,
        clinicName: null,
        clinicCode: null,
        isDemo: session.isDemo,
      });

      if (previousClinicId) {
        recordAuditLog({
          actorUserId: session.userId,
          actorRole: session.role,
          clinicId: previousClinicId,
          action: "admin.exited_clinic_workspace",
          entityType: "clinic",
          entityId: previousClinicId,
          metadata: {
            clinicName: session.clinicName ?? null,
            clinicCode: session.clinicCode ?? null,
          },
        });
        commitStore();
        await flushPilotDb(["audit_logs"]);
      }

      const res = NextResponse.json({ ok: true, redirectTo: "/admin" });
      attachSessionCookie(res, nextPayload);
      return res;
    }

    const clinic = db.clinics.find((c) => c.id === parsed.data.clinicId);
    if (!clinic) {
      return NextResponse.json({ error: "Clinic not found." }, { status: 404 });
    }

    const nextPayload = buildSessionPayload({
      userId: session.userId,
      email: session.email,
      fullName: session.fullName,
      role: "super_admin",
      clinicId: clinic.id,
      clinicName: clinic.name,
      clinicCode: clinic.clinic_code,
      isDemo: session.isDemo,
    });

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId: clinic.id,
      action: "admin.entered_clinic_workspace",
      entityType: "clinic",
      entityId: clinic.id,
      metadata: {
        clinicCode: clinic.clinic_code,
        clinicName: clinic.name,
      },
    });
    commitStore();
    await flushPilotDb(["audit_logs"]);

    const res = NextResponse.json({
      ok: true,
      redirectTo: "/dashboard",
      clinic: {
        id: clinic.id,
        name: clinic.name,
        clinic_code: clinic.clinic_code,
      },
    });
    attachSessionCookie(res, nextPayload);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
