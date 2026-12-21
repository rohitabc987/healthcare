import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId } from "@/lib/auth/crypto";
import { assertRole, handleApiError, requireSession } from "@/lib/auth/guards";
import { isDemoMode } from "@/lib/env";
import { commitStore, getStore } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";

const createLabSchema = z.object({
  name: z.string().min(3).max(140),
  city: z.string().min(2).max(60),
  address: z.string().min(5).max(200),
  phone: z.string().min(8).max(20),
  email: z.string().email(),
  accreditation: z.string().max(120).optional(),
  licenseNumber: z.string().min(3).max(80),
  serviceAreas: z.array(z.string()).default([]),
});

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const city = (url.searchParams.get("city") || "").toLowerCase();
    const db = getStore();

    const labs = db.laboratories
      .filter((l) =>
        session.role === "super_admin" ? true : l.approval_status === "approved" && l.is_active
      )
      .filter((l) => (!city ? true : l.city.toLowerCase() === city))
      .map((l) => ({
        ...l,
        tests: db.lab_tests.filter((t) => t.laboratory_id === l.id && t.is_active),
      }));

    return NextResponse.json({ laboratories: labs });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["super_admin"]);

    const parsed = createLabSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid laboratory details." }, { status: 400 });
    }

    const db = getStore();
    const lab = {
      id: generateId(),
      name: parsed.data.name.trim(),
      city: parsed.data.city.trim(),
      address: parsed.data.address.trim(),
      phone: parsed.data.phone.trim(),
      email: parsed.data.email.trim(),
      accreditation: parsed.data.accreditation?.trim() || "Verification Pending",
      license_number: parsed.data.licenseNumber.trim(),
      service_areas: parsed.data.serviceAreas,
      approval_status: "pending" as const,
      is_active: true,
      is_demo: isDemoMode(),
      created_at: new Date().toISOString(),
    };
    db.laboratories.unshift(lab);

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId: null,
      action: "lab.created",
      entityType: "laboratory",
      entityId: lab.id,
    });
    commitStore();
    return NextResponse.json({ laboratory: lab }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
