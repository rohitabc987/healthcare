import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId, generateShortId } from "@/lib/auth/crypto";
import {
  assertRole,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
import { commitStore, flushPilotDb, getStore, hydratePilotDb } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";
import { buildUserSearchTokens } from "@/lib/services/patient-identity";
import { normalizePhone } from "@/lib/utils";

const inviteSchema = z.object({
  fullName: z.string().min(2).max(120),
  phone: z.string().min(10).max(20),
  email: z.string().email().optional().or(z.literal("")),
  staffRole: z.enum(["clinic_owner", "doctor", "receptionist"]),
  title: z.string().max(100).optional(),
});

const patchSchema = z.object({
  staffId: z.string().min(1),
  isActive: z.boolean(),
});

export async function GET() {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "super_admin"]);
    const clinicId = requireClinicContext(session);
    await hydratePilotDb(["clinic_staff", "users", "user_roles"]);
    const db = getStore();

    const staff = db.clinic_staff
      .filter((s) => s.clinic_id === clinicId)
      .map((s) => {
        const user = db.users.find((u) => u.id === s.user_id);
        return {
          ...s,
          full_name: user?.full_name ?? "Unknown",
          email: user?.email ?? "",
          phone: user?.phone ?? null,
          user_is_active: user?.is_active ?? false,
          last_login_at: user?.last_login_at ?? null,
        };
      });
    return NextResponse.json({ staff });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "super_admin"]);
    const clinicId = requireClinicContext(session);

    const parsed = inviteSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Provide a valid full name, mobile number, and role." },
        { status: 400 }
      );
    }

    await hydratePilotDb(["clinic_staff", "users", "user_roles"]);
    const db = getStore();
    const phone = normalizePhone(parsed.data.phone);
    if (db.users.some((u) => u.phone && normalizePhone(u.phone) === phone)) {
      return NextResponse.json(
        { error: "A user with this mobile number already exists." },
        { status: 409 }
      );
    }

    const email = parsed.data.email?.trim().toLowerCase() || "";
    const nowIso = new Date().toISOString();
    const userId = generateShortId(8);
    db.users.push({
      id: userId,
      email,
      full_name: parsed.data.fullName.trim(),
      phone,
      role: parsed.data.staffRole,
      clinic_id: clinicId,
      search_tokens: buildUserSearchTokens({
        userId,
        fullName: parsed.data.fullName.trim(),
        phone,
        email,
      }),
      is_active: true,
      last_login_at: null,
      created_at: nowIso,
      updated_at: nowIso,
    });

    db.user_roles.push({
      id: generateId(),
      user_id: userId,
      role: parsed.data.staffRole,
      clinic_id: clinicId,
      created_at: nowIso,
    });

    const staffRecord = {
      id: generateId(),
      clinic_id: clinicId,
      user_id: userId,
      staff_role: parsed.data.staffRole,
      title: parsed.data.title?.trim() || null,
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    };
    db.clinic_staff.push(staffRecord);

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId,
      action: "staff.invited",
      entityType: "clinic_staff",
      entityId: staffRecord.id,
      metadata: { role: parsed.data.staffRole, loginMethod: "mobile_otp" },
    });

    commitStore();
    await flushPilotDb(["users", "user_roles", "clinic_staff", "audit_logs"]);
    return NextResponse.json({ staff: staffRecord }, { status: 201 });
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
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    await hydratePilotDb(["clinic_staff", "users", "user_roles"]);
    const db = getStore();
    const record = db.clinic_staff.find(
      (s) => s.id === parsed.data.staffId && s.clinic_id === clinicId
    );
    if (!record) {
      return NextResponse.json({ error: "Staff member not found." }, { status: 404 });
    }

    record.is_active = parsed.data.isActive;
    record.updated_at = new Date().toISOString();
    const user = db.users.find((u) => u.id === record.user_id);
    if (user) {
      user.is_active = parsed.data.isActive;
      user.updated_at = record.updated_at;
    }

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId,
      action: parsed.data.isActive ? "staff.activated" : "staff.deactivated",
      entityType: "clinic_staff",
      entityId: record.id,
    });
    commitStore();
    await flushPilotDb(["users", "clinic_staff", "audit_logs"]);
    return NextResponse.json({ staff: record });
  } catch (err) {
    return handleApiError(err);
  }
}
