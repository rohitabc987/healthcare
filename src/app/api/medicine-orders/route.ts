import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId } from "@/lib/auth/crypto";
import {
  assertRole,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
import { commitStore, getStore } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/services/audit";

const createOrderSchema = z.object({
  patientId: z.string().min(1),
  pharmacyId: z.string().min(1),
  prescriptionReference: z.string().min(3).max(200),
  deliveryAddress: z.string().min(5).max(240),
  notes: z.string().max(400).optional(),
  items: z
    .array(
      z.object({
        medicineName: z.string().min(2).max(120),
        dosageInstruction: z.string().max(120).optional(),
        quantity: z.number().int().min(1).max(100),
      })
    )
    .min(1),
  prescriptionVerifiedConfirmed: z.boolean().refine((v) => v === true, {
    message: "Prescription-only orders require a valid practitioner prescription.",
  }),
});

export async function GET() {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId =
      session.role === "super_admin" && !session.clinicId
        ? null
        : requireClinicContext(session);

    const db = getStore();
    const orders = db.medicine_orders
      .filter((o) => (clinicId ? o.clinic_id === clinicId : true))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((o) => ({
        ...o,
        patient_name: db.patients.find((p) => p.id === o.patient_id)?.full_name ?? "Patient",
        clinic_name: db.clinics.find((c) => c.id === o.clinic_id)?.name ?? "Clinic",
        pharmacy_name:
          db.pharmacies.find((p) => p.id === o.pharmacy_id)?.name ?? "Pharmacy",
        items: db.medicine_order_items.filter((i) => i.medicine_order_id === o.id),
      }));

    return NextResponse.json({ orders });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);

    const parsed = createOrderSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Invalid medicine order request. Prescription confirmation is required.",
        },
        { status: 400 }
      );
    }

    const db = getStore();
    const clinic = db.clinics.find((c) => c.id === clinicId);
    const pharmacy = db.pharmacies.find(
      (p) => p.id === parsed.data.pharmacyId && p.approval_status === "approved"
    );
    if (!clinic || !pharmacy) {
      return NextResponse.json(
        { error: "Selected pharmacy is not licensed/approved." },
        { status: 400 }
      );
    }

    const link = db.clinic_patients.find(
      (cp) => cp.clinic_id === clinicId && cp.patient_id === parsed.data.patientId
    );
    if (!link) {
      return NextResponse.json({ error: "Patient not found in clinic." }, { status: 404 });
    }

    const nowIso = new Date().toISOString();
    const orderId = generateId();
    const order = {
      id: orderId,
      clinic_id: clinicId,
      patient_id: parsed.data.patientId,
      pharmacy_id: pharmacy.id,
      prescription_id: null,
      status: "prescription_verification_pending" as const,
      quoted_amount_inr: null,
      patient_approved_at: null,
      rejection_reason: null,
      delivery_address: parsed.data.deliveryAddress.trim(),
      notes: `${parsed.data.prescriptionReference.trim()}${
        parsed.data.notes ? ` — ${parsed.data.notes.trim()}` : ""
      }`,
      is_demo: Boolean(clinic.is_demo),
      created_at: nowIso,
      updated_at: nowIso,
    };
    db.medicine_orders.unshift(order);

    for (const item of parsed.data.items) {
      db.medicine_order_items.push({
        id: generateId(),
        medicine_order_id: orderId,
        medicine_name: item.medicineName.trim(),
        dosage_instruction: item.dosageInstruction?.trim() || null,
        quantity: item.quantity,
        unit_price_inr: null,
      });
    }

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId,
      action: "medicine_order.requested",
      entityType: "medicine_order",
      entityId: orderId,
    });
    commitStore();
    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
