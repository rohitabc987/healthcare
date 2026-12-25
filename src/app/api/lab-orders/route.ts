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
  doctorId: z.string().optional(),
  laboratoryId: z.string().min(1),
  testIds: z.array(z.string().min(1)).min(1),
  collectionType: z.enum(["home_collection", "lab_visit"]),
  preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  clinicalAuthorizationConfirmed: z.boolean().default(false),
  notes: z.string().max(400).optional(),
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
    const orders = db.lab_orders
      .filter((o) => (clinicId ? o.clinic_id === clinicId : true))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((o) => ({
        ...o,
        patient_name: db.patients.find((p) => p.id === o.patient_id)?.full_name ?? "Patient",
        clinic_name: db.clinics.find((c) => c.id === o.clinic_id)?.name ?? "Clinic",
        doctor_name: o.doctor_id
          ? db.doctors.find((d) => d.id === o.doctor_id)?.full_name ?? "Doctor"
          : "—",
        laboratory_name:
          db.laboratories.find((l) => l.id === o.laboratory_id)?.name ?? "Laboratory",
        items: db.lab_order_items.filter((i) => i.lab_order_id === o.id),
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
        { error: "Invalid lab booking request.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = getStore();
    const clinic = db.clinics.find((c) => c.id === clinicId);
    const lab = db.laboratories.find(
      (l) => l.id === parsed.data.laboratoryId && l.approval_status === "approved"
    );
    if (!clinic || !lab) {
      return NextResponse.json(
        { error: "Selected laboratory is not approved or does not exist." },
        { status: 400 }
      );
    }

    const link = db.clinic_patients.find(
      (cp) => cp.clinic_id === clinicId && cp.patient_id === parsed.data.patientId
    );
    if (!link) {
      return NextResponse.json({ error: "Patient not found in clinic." }, { status: 404 });
    }

    const selectedTests = db.lab_tests.filter(
      (t) =>
        t.laboratory_id === lab.id &&
        parsed.data.testIds.includes(t.id) &&
        t.is_active
    );
    if (selectedTests.length === 0) {
      return NextResponse.json({ error: "Select at least one valid test." }, { status: 400 });
    }

    const requiresAuth = selectedTests.some((t) => t.requires_authorization);
    if (requiresAuth && !parsed.data.clinicalAuthorizationConfirmed) {
      return NextResponse.json(
        {
          error:
            "One or more selected tests require confirmation of practitioner clinical authorization.",
        },
        { status: 400 }
      );
    }

    const totalAmount = selectedTests.reduce((sum, t) => sum + t.price_inr, 0);
    const nowIso = new Date().toISOString();
    const orderId = generateId();

    const order = {
      id: orderId,
      clinic_id: clinicId,
      patient_id: parsed.data.patientId,
      doctor_id: parsed.data.doctorId ?? null,
      laboratory_id: lab.id,
      collection_type: parsed.data.collectionType,
      preferred_date: parsed.data.preferredDate,
      status: "requested" as const,
      total_amount_inr: totalAmount,
      report_file_path: null,
      clinical_authorization_confirmed: parsed.data.clinicalAuthorizationConfirmed,
      notes: parsed.data.notes?.trim() || null,
      is_demo: Boolean(clinic.is_demo),
      created_at: nowIso,
      updated_at: nowIso,
    };
    db.lab_orders.unshift(order);

    for (const test of selectedTests) {
      db.lab_order_items.push({
        id: generateId(),
        lab_order_id: orderId,
        lab_test_id: test.id,
        test_name_snapshot: test.name,
        price_inr: test.price_inr,
      });
    }

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId,
      action: "lab_order.requested",
      entityType: "lab_order",
      entityId: orderId,
      metadata: { labId: lab.id, totalAmount },
    });

    commitStore();
    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
