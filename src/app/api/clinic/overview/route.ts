import { NextResponse } from "next/server";
import {
  assertRole,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
import { CACHE_TAGS, cachedServerRead } from "@/lib/cache/server-cache";
import { getServerConfig } from "@/lib/env";
import { getFirebaseAdminDb } from "@/lib/firebase/admin";
import { getStore } from "@/lib/repositories";
import {
  getIstTodayKey,
  loadScalableClinicDashboardStats,
} from "@/lib/repositories/counters";
import type { AppointmentRecord, ClinicRecord } from "@/lib/types";
import { addDaysIsoDate } from "@/lib/utils";

const getCachedProductionClinicOverview = cachedServerRead(
  async (clinicId: string, safeDays: number) => {
    const fsDb = getFirebaseAdminDb();
    const today = getIstTodayKey();
    const trendDates = Array.from({ length: 7 }).map((_, idx) =>
      addDaysIsoDate(today, idx - 3)
    );

    const [clinicDoc, stats, todayApptsSnap] = await Promise.all([
      fsDb.collection("clinics").doc(clinicId).get(),
      loadScalableClinicDashboardStats(fsDb, clinicId, trendDates),
      // Single-field query on today's date (no composite index needed)
      fsDb.collection("appointments").where("appointment_date", "==", today).get(),
    ]);

    if (!clinicDoc.exists) return null;
    const clinic = { ...clinicDoc.data(), id: clinicDoc.id } as ClinicRecord;

    const clinicTodayAppts = todayApptsSnap.docs
      .map((d) => ({ ...d.data(), id: d.id }) as AppointmentRecord)
      .filter((a) => a.clinic_id === clinicId)
      .sort((a, b) => a.start_time.localeCompare(b.start_time))
      .slice(0, 6);

    const patientIds = [...new Set(clinicTodayAppts.map((a) => a.patient_id).filter(Boolean))];
    const doctorIds = [...new Set(clinicTodayAppts.map((a) => a.doctor_id).filter(Boolean))];

    const [patientDocs, doctorDocs] = await Promise.all([
      patientIds.length > 0
        ? fsDb.getAll(...patientIds.map((pid) => fsDb.collection("patients").doc(pid)))
        : Promise.resolve([]),
      doctorIds.length > 0
        ? fsDb.getAll(...doctorIds.map((did) => fsDb.collection("doctors").doc(did)))
        : Promise.resolve([]),
    ]);

    const patientNames = new Map(
      patientDocs.map((d) => [d.id, (d.data()?.full_name as string) || "Patient"])
    );
    const doctorNames = new Map(
      doctorDocs.map((d) => [d.id, (d.data()?.full_name as string) || "Doctor"])
    );

    const todayRow = stats.dailyTrend.find((d) => d.fullDate === today);
    const upcomingAppointments = stats.dailyTrend
      .filter((d) => d.fullDate > today)
      .reduce((sum, d) => sum + d.appointments, 0);

    return {
      clinic,
      rangeDays: safeDays,
      metrics: {
        totalPatients: stats.patients,
        newPatients: 0,
        todaysAppointments: todayRow?.appointments ?? 0,
        upcomingAppointments,
        followupsDueToday: todayRow?.followupsPending ?? 0,
        pendingFollowups:
          stats.fuUpcoming + stats.fuReminderSent + stats.fuPatientResponded,
        overdueFollowups: stats.fuOverdue,
        completedFollowups: stats.fuCompleted,
        pendingOnlineRequests: stats.pendingOnlineRequests,
        pendingPhysicalRequests: stats.pendingPhysicalRequests,
        completedAppointments: stats.completedAppointments,
        pendingCallbacks: stats.pendingCallbacks,
        unreadMessages: 0,
        pendingLabBookings: 0,
        pendingMedicineOrders: 0,
        dueReminders: 0,
      },
      dailyTrend: stats.dailyTrend.map(({ date, appointments, followups }) => ({
        date,
        appointments,
        followups,
      })),
      followupBreakdown: [
        { name: "Upcoming", count: stats.fuUpcoming },
        { name: "Reminder Sent", count: stats.fuReminderSent },
        { name: "Responded", count: stats.fuPatientResponded },
        { name: "Booked", count: stats.fuAppointmentBooked },
        { name: "Completed", count: stats.fuCompleted },
        { name: "Overdue", count: stats.fuOverdue },
      ],
      todaySchedule: clinicTodayAppts.map((a) => ({
        ...a,
        patient_name: patientNames.get(a.patient_id) ?? "Patient",
        doctor_name: doctorNames.get(a.doctor_id) ?? "Doctor",
      })),
      totalMessages: 0,
      deliveredMessages: 0,
    };
  },
  ["clinic-overview-v2"],
  (clinicId) => [CACHE_TAGS.clinic(clinicId)],
  120
);

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);

    const url = new URL(request.url);
    const rangeDays = Number(url.searchParams.get("days") || "30");
    const safeDays = [7, 14, 30, 90].includes(rangeDays) ? rangeDays : 30;
    const cfg = getServerConfig();

    if (cfg.appMode === "production") {
      const payload = await getCachedProductionClinicOverview(clinicId, safeDays);
      if (!payload) {
        return NextResponse.json({ error: "Clinic not found." }, { status: 404 });
      }
      return NextResponse.json({
        appMode: cfg.appMode,
        whatsappMode: cfg.whatsappMode,
        ...payload,
      });
    }

    // DEMO MODE: reads directly from in-memory store (zero Firestore cost).
    const cutoff = Date.now() - safeDays * 86400 * 1000;
    const today = getIstTodayKey();
    const db = getStore();
    const clinic = db.clinics.find((c) => c.id === clinicId);
    if (!clinic) {
      return NextResponse.json({ error: "Clinic not found." }, { status: 404 });
    }

    const links = db.clinic_patients.filter((cp) => cp.clinic_id === clinicId && cp.is_active);
    const newPatients = links.filter((cp) => new Date(cp.created_at).getTime() >= cutoff).length;

    const appts = db.appointments.filter((a) => a.clinic_id === clinicId);
    const todaysAppointments = appts.filter(
      (a) => a.appointment_date === today && a.status !== "cancelled" && a.status !== "rejected"
    ).length;
    const upcomingAppointments = appts.filter(
      (a) => a.appointment_date > today && a.status !== "cancelled" && a.status !== "rejected"
    ).length;

    const followups = db.followups.filter((f) => f.clinic_id === clinicId);
    const followupsDueToday = followups.filter(
      (f) => f.followup_date === today && !["completed", "cancelled"].includes(f.status)
    ).length;
    const pendingFollowups = followups.filter((f) =>
      ["upcoming", "reminder_sent", "patient_responded"].includes(f.status)
    ).length;
    const overdueFollowups = followups.filter(
      (f) =>
        f.status === "overdue" ||
        (f.followup_date < today && !["completed", "cancelled"].includes(f.status))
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
        unreadMessages: 0,
        pendingLabBookings: 0,
        pendingMedicineOrders: 0,
        dueReminders: 0,
      },
      dailyTrend,
      followupBreakdown,
      todaySchedule,
      totalMessages: 0,
      deliveredMessages: 0,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
