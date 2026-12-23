import { NextResponse } from "next/server";
import {
  assertRole,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
import { getServerConfig } from "@/lib/env";
import { getStore, hydratePilotDb } from "@/lib/repositories";
import { addDaysIsoDate, todayIsoDate } from "@/lib/utils";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);

    const url = new URL(request.url);
    const rangeDays = Number(url.searchParams.get("days") || "30");
    const safeDays = [7, 14, 30, 90].includes(rangeDays) ? rangeDays : 30;
    const cutoff = Date.now() - safeDays * 86400 * 1000;
    const today = todayIsoDate();

    await hydratePilotDb([
      "clinics",
      "clinic_patients",
      "patients",
      "doctors",
      "appointments",
      "followups",
      "followup_reminders",
      "callback_requests",
      "conversations",
      "messages",
      "lab_orders",
      "medicine_orders",
    ]);
    const db = getStore();
    const clinic = db.clinics.find((c) => c.id === clinicId);
    if (!clinic) {
      return NextResponse.json({ error: "Clinic not found." }, { status: 404 });
    }

    const links = db.clinic_patients.filter((cp) => cp.clinic_id === clinicId && cp.is_active);
    const newPatients = links.filter((cp) => new Date(cp.created_at).getTime() >= cutoff).length;

    const appts = db.appointments.filter((a) => a.clinic_id === clinicId);
    const todaysAppointments = appts.filter(
      (a) => a.appointment_date === today && a.status !== "cancelled"
    ).length;
    const upcomingAppointments = appts.filter(
      (a) => a.appointment_date > today && a.status !== "cancelled"
    ).length;

    const followups = db.followups.filter((f) => f.clinic_id === clinicId);
    const followupsDueToday = followups.filter(
      (f) =>
        f.followup_date === today &&
        !["completed", "cancelled"].includes(f.status)
    ).length;
    const pendingFollowups = followups.filter((f) =>
      ["upcoming", "reminder_sent", "patient_responded"].includes(f.status)
    ).length;
    const overdueFollowups = followups.filter(
      (f) =>
        f.status === "overdue" ||
        (f.followup_date < today &&
          !["completed", "cancelled"].includes(f.status))
    ).length;
    const completedFollowups = followups.filter((f) => f.status === "completed").length;

    const pendingOnlineRequests = appts.filter(
      (a) =>
        a.status === "requested" &&
        (a.consultation_mode === "online_audio" ||
          a.consultation_mode === "online_video" ||
          a.appointment_type === "teleconsult")
    ).length;
    const pendingPhysicalRequests = appts.filter(
      (a) =>
        a.status === "requested" &&
        a.consultation_mode !== "online_audio" &&
        a.consultation_mode !== "online_video" &&
        a.appointment_type !== "teleconsult"
    ).length;
    const completedAppointments = appts.filter((a) => a.status === "completed").length;
    const pendingCallbacks = (db.callback_requests || []).filter(
      (cb) => cb.clinic_id === clinicId && cb.status === "pending"
    ).length;

    const unreadMessages = db.conversations
      .filter((c) => c.clinic_id === clinicId)
      .reduce((acc, c) => acc + c.unread_count, 0);

    const pendingLabBookings = db.lab_orders.filter(
      (o) => o.clinic_id === clinicId && !["report_ready", "cancelled"].includes(o.status)
    ).length;

    const pendingMedicineOrders = db.medicine_orders.filter(
      (o) =>
        o.clinic_id === clinicId && !["delivered", "rejected", "cancelled"].includes(o.status)
    ).length;

    // 7-day appointment & message trend from real database rows
    const dailyTrend = Array.from({ length: 7 }).map((_, idx) => {
      const date = addDaysIsoDate(today, idx - 3);
      return {
        date: date.slice(5),
        appointments: appts.filter((a) => a.appointment_date === date).length,
        followups: followups.filter((f) => f.followup_date === date).length,
      };
    });

    const followupBreakdown = [
      { name: "Upcoming", count: followups.filter((f) => f.status === "upcoming").length },
      { name: "Reminder Sent", count: followups.filter((f) => f.status === "reminder_sent").length },
      { name: "Responded", count: followups.filter((f) => f.status === "patient_responded").length },
      { name: "Booked", count: followups.filter((f) => f.status === "appointment_booked").length },
      { name: "Completed", count: followups.filter((f) => f.status === "completed").length },
      { name: "Overdue", count: followups.filter((f) => f.status === "overdue").length },
    ];

    const todaySchedule = appts
      .filter((a) => a.appointment_date === today)
      .sort((a, b) => a.start_time.localeCompare(b.start_time))
      .slice(0, 6)
      .map((a) => ({
        ...a,
        patient_name: db.patients.find((p) => p.id === a.patient_id)?.full_name ?? "Patient",
        doctor_name: db.doctors.find((d) => d.id === a.doctor_id)?.full_name ?? "Doctor",
      }));

    const dueReminders = db.followup_reminders.filter(
      (r) =>
        r.clinic_id === clinicId &&
        r.status === "scheduled" &&
        new Date(r.scheduled_for).getTime() <= Date.now()
    ).length;

    const cfg = getServerConfig();

    return NextResponse.json({
      clinic,
      appMode: cfg.appMode,
      whatsappMode: cfg.whatsappMode,
      rangeDays: safeDays,
      metrics: {
        totalPatients: links.length,
        newPatients,
        todaysAppointments,
        upcomingAppointments,
        followupsDueToday,
        pendingFollowups,
        overdueFollowups,
        completedFollowups,
        pendingOnlineRequests,
        pendingPhysicalRequests,
        completedAppointments,
        pendingCallbacks,
        unreadMessages,
        pendingLabBookings,
        pendingMedicineOrders,
        dueReminders,
      },
      dailyTrend,
      followupBreakdown,
      todaySchedule,
      totalMessages: db.messages.filter((m) => m.clinic_id === clinicId).length,
      deliveredMessages: db.messages.filter(
        (m) =>
          m.clinic_id === clinicId &&
          m.direction === "outbound" &&
          ["delivered", "read"].includes(m.delivery_status)
      ).length,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
