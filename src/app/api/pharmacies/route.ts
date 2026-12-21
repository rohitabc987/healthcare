import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId } from "@/lib/auth/crypto";
import { assertRole, handleApiError, requireSession } from "@/lib/auth/guards";
import { isDemoMode } from "@/lib/env";
import { commitStore, getStore } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";

const createSchema = z.object({
  name: z.string().min(3).max(140),
  city: z.string().min(2).max(60),
  address: z.string().min(5).max(200),
  phone: z.string().min(8).max(20),
  email: z.string().email(),
  drugLicenseNumber: z.string().min(4).max(80),
});

export async function GET() {
  try {
    const session = await requireSession();
    const db = getStore();
    const pharmacies = db.pharmacies.filter((p) =>
      session.role === "super_admin" ? true : p.approval_status === "approved" && p.is_active
    );
    return NextResponse.json({ pharmacies });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["super_admin"]);

    const parsed = createSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid pharmacy details." }, { status: 400 });
    }

    const db = getStore();
    const pharmacy = {
      id: generateId(),
      name: parsed.data.name.trim(),
      city: parsed.data.city.trim(),
      address: parsed.data.address.trim(),
      phone: parsed.data.phone.trim(),
      email: parsed.data.email.trim(),
      drug_license_number: parsed.data.drugLicenseNumber.trim(),
      approval_status: "pending" as const,
      is_active: true,
      is_demo: isDemoMode(),
      created_at: new Date().toISOString(),
    };
    db.pharmacies.unshift(pharmacy);
    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId: null,
      action: "pharmacy.created",
      entityType: "pharmacy",
      entityId: pharmacy.id,
    });
    commitStore();
    return NextResponse.json({ pharmacy }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
