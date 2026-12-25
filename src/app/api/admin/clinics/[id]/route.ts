import { NextResponse } from "next/server";
import { z } from "zod";
import { assertRole, handleApiError, requireSession } from "@/lib/auth/guards";
import { commitStore, flushPilotDb, getStore, hydratePilotDb } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";
import { normalizePhone } from "@/lib/utils";

const patchSchema = z.object({
  status: z.enum(["pending", "active", "suspended", "deactivated"]).optional(),
  clinicName: z.string().trim().min(2, "Clinic name must be at least 2 characters.").max(120).optional(),
  organizationType: z.enum(["clinic", "hospital"]).optional(),
  city: z.string().trim().min(2, "City must be at least 2 characters.").max(60).optional(),
  state: z.string().trim().min(2, "State must be at least 2 characters.").max(60).optional(),
  address: z.string().trim().min(3, "Address must be at least 3 characters.").max(240).optional(),
  phone: z.string().trim().min(10, "Enter a valid 10-digit mobile number.").max(20).optional(),
  email: z.string().trim().email("Enter a valid email address.").optional().or(z.literal("")),
  specialization: z.string().trim().max(100).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    assertRole(session, ["super_admin"]);
    const { id } = await params;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        { error: firstIssue?.message || "Please check the clinic details and try again." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const hasFieldUpdates =
      data.clinicName !== undefined ||
      data.organizationType !== undefined ||
      data.city !== undefined ||
      data.state !== undefined ||
      data.address !== undefined ||
      data.phone !== undefined ||
      data.email !== undefined ||
      data.specialization !== undefined;

    if (!data.status && !hasFieldUpdates) {
      return NextResponse.json({ error: "No updates provided." }, { status: 400 });
    }

    await hydratePilotDb(["clinics", "audit_logs"]);
    const db = getStore();
    const clinic = db.clinics.find((c) => c.id === id);
    if (!clinic) {
      return NextResponse.json({ error: "Clinic not found." }, { status: 404 });
    }

    const previousStatus = clinic.status;
    const changedFields: string[] = [];

    // Keep clinic_code strictly immutable so printed QR standees never break.
    if (data.clinicName !== undefined) {
      clinic.name = data.clinicName.trim();
      changedFields.push("name");
    }
    if (data.organizationType !== undefined) {
      clinic.organization_type = data.organizationType;
      changedFields.push("organization_type");
    }
    if (data.city !== undefined) {
      clinic.city = data.city.trim();
      changedFields.push("city");
    }
    if (data.state !== undefined) {
      clinic.state = data.state.trim();
      changedFields.push("state");
    }
    if (data.address !== undefined) {
      clinic.address = data.address.trim();
      changedFields.push("address");
    }
    if (data.phone !== undefined) {
      clinic.phone = normalizePhone(data.phone);
      changedFields.push("phone");
    }
    if (data.email !== undefined) {
      clinic.email = data.email.trim().toLowerCase();
      changedFields.push("email");
    }
    if (data.specialization !== undefined) {
      clinic.specialization = data.specialization.trim() || "General Medicine";
      changedFields.push("specialization");
    }
    if (data.status !== undefined) {
      clinic.status = data.status;
      changedFields.push("status");
    }

    clinic.updated_at = new Date().toISOString();

    const action =
      data.status && !hasFieldUpdates
        ? `clinic.status_${data.status}`
        : "clinic.updated_by_admin";

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId: clinic.id,
      action,
      entityType: "clinic",
      entityId: clinic.id,
      metadata: {
        changedFields,
        previousStatus,
        nextStatus: clinic.status,
      },
    });

    commitStore();
    await flushPilotDb(["clinics", "audit_logs"]);
    return NextResponse.json({ clinic });
  } catch (err) {
    return handleApiError(err);
  }
}
