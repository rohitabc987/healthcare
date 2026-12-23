import { NextResponse } from "next/server";
import { assertRole, handleApiError, requireSession } from "@/lib/auth/guards";
import { getEnvReadinessChecklist, getServerConfig } from "@/lib/env";
import { getStore, hydratePilotDb } from "@/lib/repositories";

export async function GET() {
  try {
    const session = await requireSession();
    assertRole(session, ["super_admin"]);
    await hydratePilotDb([
      "clinics",
      "users",
      "user_roles",
      "clinic_patients",
      "patients",
      "appointments",
      "messages",
      "webhook_events",
      "laboratories",
      "pharmacies",
      "lab_orders",
      "medicine_orders",
      "subscription_plans",
      "clinic_subscriptions",
      "support_tickets",
      "contact_inquiries",
      "audit_logs",
    ]);
    const db = getStore();
    const cfg = getServerConfig();

    const activeSubs = db.clinic_subscriptions.filter((s) => s.status === "active");
    const mrrInr = activeSubs.reduce((sum, s) => {
      const plan = db.subscription_plans.find((p) => p.id === s.plan_id);
      return sum + (plan?.monthly_price_inr ?? 0);
    }, 0);

    const clinics = db.clinics.map((c) => {
      const sub = db.clinic_subscriptions.find((s) => s.clinic_id === c.id);
      const plan = sub ? db.subscription_plans.find((p) => p.id === sub.plan_id) : null;
      return {
        ...c,
        patient_count: db.clinic_patients.filter((cp) => cp.clinic_id === c.id).length,
        appointment_count: db.appointments.filter((a) => a.clinic_id === c.id).length,
        message_count: db.messages.filter((m) => m.clinic_id === c.id).length,
        plan_name: plan?.name ?? "No Plan",
        subscription_status: sub?.status ?? "none",
      };
    });

    const users = db.users.map((u) => {
      const role = db.user_roles.find((r) => r.user_id === u.id);
      const resolvedRole = u.role ?? role?.role ?? "patient";
      const resolvedClinicId = u.clinic_id ?? role?.clinic_id ?? null;
      return {
        id: u.id,
        full_name: u.full_name,
        email: u.email,
        role: resolvedRole,
        clinic_name: resolvedClinicId
          ? db.clinics.find((c) => c.id === resolvedClinicId)?.name ?? "—"
          : "Platform",
        is_active: u.is_active,
        is_demo: Boolean(u.is_demo),
        last_login_at: u.last_login_at,
      };
    });

    return NextResponse.json({
      appMode: cfg.appMode,
      whatsappMode: cfg.whatsappMode,
      metrics: {
        totalClinics: db.clinics.length,
        activeClinics: db.clinics.filter((c) => c.status === "active").length,
        pendingClinics: db.clinics.filter((c) => c.status === "pending").length,
        totalPatients: db.patients.length,
        totalAppointments: db.appointments.length,
        totalMessages: db.messages.length,
        webhookEventsProcessed: db.webhook_events.length,
        labPartners: db.laboratories.length,
        pharmacyPartners: db.pharmacies.length,
        totalLabOrders: db.lab_orders.length,
        totalMedicineOrders: db.medicine_orders.length,
        monthlyRecurringRevenueInr: mrrInr,
        openTickets: db.support_tickets.filter((t) => t.status === "open").length,
        contactInquiries: db.contact_inquiries.length,
      },
      clinics,
      users,
      laboratories: db.laboratories,
      pharmacies: db.pharmacies,
      plans: db.subscription_plans,
      supportTickets: db.support_tickets,
      contactInquiries: db.contact_inquiries,
      auditLogs: db.audit_logs.slice(0, 50),
      webhookEvents: db.webhook_events.slice(0, 25),
      envChecklist: getEnvReadinessChecklist(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
