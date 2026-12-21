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
    "prescription_verification_pending",
    "accepted",
    "rejected",
    "payment_pending",
    "confirmed",
    "dispatched",
    "delivered",
    "cancelled",
  ]),
  quotedAmountInr: z.number().int().min(0).optional(),
  rejectionReason: z.string().max(240).optional(),
  patientApproved: z.boolean().optional(),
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
    const order = db.medicine_orders.find((o) => o.id === id);
    if (!order) {
      return NextResponse.json({ error: "Medicine order not found." }, { status: 404 });
    }
    assertClinicOwnership(session, order.clinic_id);

    const parsed = patchSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
    }

    order.status = parsed.data.status;
    if (parsed.data.quotedAmountInr !== undefined) {
      order.quoted_amount_inr = parsed.data.quotedAmountInr;
    }
    if (parsed.data.rejectionReason !== undefined) {
      order.rejection_reason = parsed.data.rejectionReason;
    }
    if (parsed.data.patientApproved) {
      order.patient_approved_at = new Date().toISOString();
    }
    order.updated_at = new Date().toISOString();
    commitStore();

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId: order.clinic_id,
      action: "medicine_order.status_updated",
      entityType: "medicine_order",
      entityId: order.id,
      metadata: { status: order.status },
    });

    return NextResponse.json({ order });
  } catch (err) {
    return handleApiError(err);
  }
}
