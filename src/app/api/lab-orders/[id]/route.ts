import { NextResponse } from "next/server";
import { z } from "zod";
import {
  assertClinicOwnership,
  assertRole,
  handleApiError,
  requireSession,
} from "@/lib/auth/guards";
import { commitStore, getStore } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";

const patchSchema = z.object({
  status: z.enum([
    "requested",
    "confirmed",
    "sample_collection_scheduled",
    "sample_collected",
    "processing",
    "report_ready",
    "cancelled",
  ]),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const { id } = await params;

    const db = getStore();
    const order = db.lab_orders.find((o) => o.id === id);
    if (!order) {
      return NextResponse.json({ error: "Lab order not found." }, { status: 404 });
    }
    assertClinicOwnership(session, order.clinic_id);

    const parsed = patchSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }

    order.status = parsed.data.status;
    order.updated_at = new Date().toISOString();
    commitStore();

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId: order.clinic_id,
      action: "lab_order.status_updated",
      entityType: "lab_order",
      entityId: order.id,
      metadata: { status: order.status },
    });

    return NextResponse.json({ order });
  } catch (err) {
    return handleApiError(err);
  }
}
