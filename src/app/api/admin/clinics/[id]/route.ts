import { NextResponse } from "next/server";
import { z } from "zod";
import { assertRole, handleApiError, requireSession } from "@/lib/auth/guards";
import { getServerConfig } from "@/lib/env";
import { getFirebaseAdminDb } from "@/lib/firebase/admin";
import { commitStore, flushPilotDb, getStore, hydratePilotDb } from "@/lib/repositories";
import { setScopedCollection } from "@/lib/repositories/firestore-sync";
import { recordAuditLog } from "@/lib/services/audit";
import { buildUserSearchTokens } from "@/lib/services/patient-identity";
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

    const isProd = getServerConfig().appMode === "production";
    const nextPhone = data.phone !== undefined ? normalizePhone(data.phone) : null;

    if (isProd) {
      const fsDb = getFirebaseAdminDb();
      const [clinicDoc, clinicUsersSnap, phoneConflictSnap] = await Promise.all([
        fsDb.collection("clinics").doc(id).get(),
        nextPhone !== null
          ? fsDb.collection("users").where("clinic_id", "==", id).get()
          : Promise.resolve(null),
        nextPhone !== null
          ? fsDb.collection("users").where("phone", "==", nextPhone).limit(2).get()
          : Promise.resolve(null),
      ]);

      setScopedCollection(
        "clinics",
        clinicDoc.exists ? [{ ...clinicDoc.data(), id: clinicDoc.id }] : []
      );
      const userMap = new Map<string, Record<string, unknown>>();
      for (const d of clinicUsersSnap?.docs ?? []) {
        userMap.set(d.id, { ...d.data(), id: d.id });
      }
      for (const d of phoneConflictSnap?.docs ?? []) {
        userMap.set(d.id, { ...d.data(), id: d.id });
      }
      setScopedCollection("users", Array.from(userMap.values()));
      setScopedCollection("audit_logs", []);
    } else {
      await hydratePilotDb([
        "clinics",
        ...(nextPhone !== null ? (["users"] as const) : []),
        "audit_logs",
      ]);
    }

    const db = getStore();
    const clinic = db.clinics.find((c) => c.id === id);
    if (!clinic) {
      return NextResponse.json({ error: "Clinic not found." }, { status: 404 });
    }

    const previousStatus = clinic.status;
    const previousPhone = clinic.phone;
    const changedFields: string[] = [];
    const nowIso = new Date().toISOString();
    let ownerLoginUpdated = false;

    // Sync primary mobile changes to the clinic_owner OTP login account too!
    if (nextPhone !== null && nextPhone !== previousPhone) {
      const ownerUser =
        db.users.find(
          (u) => u.clinic_id === clinic.id && u.role === "clinic_owner"
        ) ||
        db.users.find(
          (u) =>
            u.clinic_id === clinic.id &&
            u.phone &&
            normalizePhone(u.phone) === normalizePhone(previousPhone)
        );

      const conflict = db.users.find(
        (u) =>
          u.id !== ownerUser?.id &&
          u.phone &&
          normalizePhone(u.phone) === nextPhone
      );
      if (conflict) {
        return NextResponse.json(
          {
            error:
              "Another account already uses this mobile number. Choose a different number.",
          },
          { status: 409 }
        );
      }

      clinic.phone = nextPhone;
      changedFields.push("phone");

      if (ownerUser) {
        ownerUser.phone = nextPhone;
        ownerUser.search_tokens = buildUserSearchTokens({
          userId: ownerUser.id,
          fullName: ownerUser.full_name,
          phone: nextPhone,
          email: ownerUser.email,
        });
        ownerUser.updated_at = nowIso;
        ownerLoginUpdated = true;
      }
    }

    // Keep clinic_code strictly immutable so printed QR standees never break.
    if (data.clinicName !== undefined && data.clinicName.trim() !== clinic.name) {
      clinic.name = data.clinicName.trim();
      changedFields.push("name");
    }
    if (data.organizationType !== undefined && data.organizationType !== clinic.organization_type) {
      clinic.organization_type = data.organizationType;
      changedFields.push("organization_type");
    }
    if (data.city !== undefined && data.city.trim() !== clinic.city) {
      clinic.city = data.city.trim();
      changedFields.push("city");
    }
    if (data.state !== undefined && data.state.trim() !== clinic.state) {
      clinic.state = data.state.trim();
      changedFields.push("state");
    }
    if (data.address !== undefined && data.address.trim() !== clinic.address) {
      clinic.address = data.address.trim();
      changedFields.push("address");
    }
    if (data.email !== undefined && data.email.trim().toLowerCase() !== clinic.email) {
      clinic.email = data.email.trim().toLowerCase();
      changedFields.push("email");
    }
    if (data.specialization !== undefined) {
      const nextSpec = data.specialization.trim() || "General Medicine";
      if (nextSpec !== clinic.specialization) {
        clinic.specialization = nextSpec;
        changedFields.push("specialization");
      }
    }
    if (data.status !== undefined && data.status !== clinic.status) {
      clinic.status = data.status;
      changedFields.push("status");
    }

    clinic.updated_at = nowIso;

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
        ownerLoginUpdated,
      },
    });

    commitStore();
    await flushPilotDb([
      "clinics",
      ...(ownerLoginUpdated ? (["users"] as const) : []),
      "audit_logs",
    ]);
    return NextResponse.json({ clinic, ownerLoginUpdated });
  } catch (err) {
    return handleApiError(err);
  }
}
