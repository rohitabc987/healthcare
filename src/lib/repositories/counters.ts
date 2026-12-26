import { FieldValue, type Firestore, type WriteBatch } from "firebase-admin/firestore";
import type { CollectionKey } from "./firestore-sync";

const STATS_COLLECTION = "platform_stats";

export function getIstTodayKey(): string {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });
}

function isCountedAppointment(row: Record<string, unknown> | null): boolean {
  if (!row) return false;
  return row.status !== "cancelled" && row.status !== "rejected";
}

function isCountedFollowup(row: Record<string, unknown> | null): boolean {
  if (!row) return false;
  return row.status !== "cancelled";
}

function isActiveDoctor(row: Record<string, unknown> | null): boolean {
  if (!row) return false;
  return row.is_active !== false;
}

function isPendingInquiry(row: Record<string, unknown> | null): boolean {
  if (!row) return false;
  return row.status !== "closed";
}

export interface CounterDeltaAccumulator {
  global: Record<string, number>;
  daily: Map<string, Record<string, number>>;
  clinic: Map<string, Record<string, number>>;
  clinicDaily: Map<string, Record<string, number>>;
}

export function createCounterAccumulator(): CounterDeltaAccumulator {
  return {
    global: {},
    daily: new Map(),
    clinic: new Map(),
    clinicDaily: new Map(),
  };
}

function addField(target: Record<string, number>, field: string, delta: number): void {
  if (delta === 0) return;
  target[field] = (target[field] ?? 0) + delta;
}

function addMapField(
  map: Map<string, Record<string, number>>,
  key: string,
  field: string,
  delta: number
): void {
  if (!key || delta === 0) return;
  let bucket = map.get(key);
  if (!bucket) {
    bucket = {};
    map.set(key, bucket);
  }
  addField(bucket, field, delta);
}

/**
 * Computes exact atomic counter deltas from a single document diff
 * (prev = snapshot before flush, next = document being saved, null = deleted).
 */
export function recordCounterDiff(
  acc: CounterDeltaAccumulator,
  col: CollectionKey,
  prev: Record<string, unknown> | null,
  next: Record<string, unknown> | null
): void {
  const prevClinicId = typeof prev?.clinic_id === "string" ? prev.clinic_id : "";
  const nextClinicId = typeof next?.clinic_id === "string" ? next.clinic_id : "";

  switch (col) {
    case "clinics": {
      if (!prev && next) addField(acc.global, "totalClinics", 1);
      if (prev && !next) addField(acc.global, "totalClinics", -1);
      break;
    }

    case "patients": {
      if (!prev && next) addField(acc.global, "totalPatients", 1);
      if (prev && !next) addField(acc.global, "totalPatients", -1);
      break;
    }

    case "clinic_patients": {
      if (prev && !next && prevClinicId) {
        addMapField(acc.clinic, prevClinicId, "patients", -1);
      } else if (!prev && next && nextClinicId) {
        addMapField(acc.clinic, nextClinicId, "patients", 1);
      } else if (prev && next && prevClinicId !== nextClinicId) {
        addMapField(acc.clinic, prevClinicId, "patients", -1);
        addMapField(acc.clinic, nextClinicId, "patients", 1);
      }
      break;
    }

    case "doctors": {
      const wasActive = isActiveDoctor(prev);
      const nowActive = isActiveDoctor(next);
      if (wasActive && !nowActive) addField(acc.global, "totalDoctors", -1);
      if (!wasActive && nowActive) addField(acc.global, "totalDoctors", 1);
      if (wasActive && prevClinicId && (!nowActive || prevClinicId !== nextClinicId)) {
        addMapField(acc.clinic, prevClinicId, "doctors", -1);
      }
      if (nowActive && nextClinicId && (!wasActive || prevClinicId !== nextClinicId)) {
        addMapField(acc.clinic, nextClinicId, "doctors", 1);
      }
      break;
    }

    case "appointments": {
      if (!prev && next) {
        addField(acc.global, "totalAppointments", 1);
        if (nextClinicId) addMapField(acc.clinic, nextClinicId, "appointments", 1);
      } else if (prev && !next) {
        addField(acc.global, "totalAppointments", -1);
        if (prevClinicId) addMapField(acc.clinic, prevClinicId, "appointments", -1);
      }

      const prevDate = typeof prev?.appointment_date === "string" ? prev.appointment_date : "";
      const nextDate = typeof next?.appointment_date === "string" ? next.appointment_date : "";
      const prevActive = isCountedAppointment(prev);
      const nextActive = isCountedAppointment(next);

      if (prevActive && prevDate) {
        addMapField(acc.daily, prevDate, "appointments", -1);
        if (prevClinicId) {
          addMapField(acc.clinicDaily, `${prevClinicId}_${prevDate}`, "appointments", -1);
        }
      }
      if (nextActive && nextDate) {
        addMapField(acc.daily, nextDate, "appointments", 1);
        if (nextClinicId) {
          addMapField(acc.clinicDaily, `${nextClinicId}_${nextDate}`, "appointments", 1);
        }
      }

      // Per-clinic appointment status buckets
      const isOnline = (r: Record<string, unknown> | null) =>
        Boolean(r) &&
        (r?.consultation_mode === "online_audio" ||
          r?.consultation_mode === "online_video" ||
          r?.appointment_type === "teleconsult");

      const wasCompleted = prev?.status === "completed";
      const nowCompleted = next?.status === "completed";
      if (wasCompleted && prevClinicId && (!nowCompleted || prevClinicId !== nextClinicId)) {
        addMapField(acc.clinic, prevClinicId, "completedAppointments", -1);
      }
      if (nowCompleted && nextClinicId && (!wasCompleted || prevClinicId !== nextClinicId)) {
        addMapField(acc.clinic, nextClinicId, "completedAppointments", 1);
      }

      const wasReqOnline = prev?.status === "requested" && isOnline(prev);
      const nowReqOnline = next?.status === "requested" && isOnline(next);
      if (wasReqOnline && prevClinicId && (!nowReqOnline || prevClinicId !== nextClinicId)) {
        addMapField(acc.clinic, prevClinicId, "pendingOnlineRequests", -1);
      }
      if (nowReqOnline && nextClinicId && (!wasReqOnline || prevClinicId !== nextClinicId)) {
        addMapField(acc.clinic, nextClinicId, "pendingOnlineRequests", 1);
      }

      const wasReqPhysical = prev?.status === "requested" && !isOnline(prev);
      const nowReqPhysical = next?.status === "requested" && !isOnline(next);
      if (wasReqPhysical && prevClinicId && (!nowReqPhysical || prevClinicId !== nextClinicId)) {
        addMapField(acc.clinic, prevClinicId, "pendingPhysicalRequests", -1);
      }
      if (nowReqPhysical && nextClinicId && (!wasReqPhysical || prevClinicId !== nextClinicId)) {
        addMapField(acc.clinic, nextClinicId, "pendingPhysicalRequests", 1);
      }
      break;
    }

    case "followups": {
      if (!prev && next) {
        addField(acc.global, "totalFollowups", 1);
        if (nextClinicId) addMapField(acc.clinic, nextClinicId, "followups", 1);
      } else if (prev && !next) {
        addField(acc.global, "totalFollowups", -1);
        if (prevClinicId) addMapField(acc.clinic, prevClinicId, "followups", -1);
      }

      const prevDate = typeof prev?.followup_date === "string" ? prev.followup_date : "";
      const nextDate = typeof next?.followup_date === "string" ? next.followup_date : "";
      const prevActive = isCountedFollowup(prev);
      const nextActive = isCountedFollowup(next);
      const prevPendingToday =
        Boolean(prev) && prev?.status !== "completed" && prev?.status !== "cancelled";
      const nextPendingToday =
        Boolean(next) && next?.status !== "completed" && next?.status !== "cancelled";

      if (prevActive && prevDate) {
        addMapField(acc.daily, prevDate, "followups", -1);
        if (prevClinicId) {
          addMapField(acc.clinicDaily, `${prevClinicId}_${prevDate}`, "followups", -1);
        }
      }
      if (nextActive && nextDate) {
        addMapField(acc.daily, nextDate, "followups", 1);
        if (nextClinicId) {
          addMapField(acc.clinicDaily, `${nextClinicId}_${nextDate}`, "followups", 1);
        }
      }

      if (prevPendingToday && prevDate && prevClinicId) {
        addMapField(acc.clinicDaily, `${prevClinicId}_${prevDate}`, "followupsPending", -1);
      }
      if (nextPendingToday && nextDate && nextClinicId) {
        addMapField(acc.clinicDaily, `${nextClinicId}_${nextDate}`, "followupsPending", 1);
      }

      // Per-clinic follow-up status breakdown
      const TRACKED_STATUSES = [
        "upcoming",
        "reminder_sent",
        "patient_responded",
        "appointment_booked",
        "completed",
        "overdue",
      ] as const;
      const prevStatus = typeof prev?.status === "string" ? prev.status : "";
      const nextStatus = typeof next?.status === "string" ? next.status : "";
      if (prevStatus !== nextStatus || prevClinicId !== nextClinicId) {
        if (prevClinicId && (TRACKED_STATUSES as readonly string[]).includes(prevStatus)) {
          addMapField(acc.clinic, prevClinicId, `fu_${prevStatus}`, -1);
        }
        if (nextClinicId && (TRACKED_STATUSES as readonly string[]).includes(nextStatus)) {
          addMapField(acc.clinic, nextClinicId, `fu_${nextStatus}`, 1);
        }
      }
      break;
    }

    case "callback_requests": {
      const wasPending = prev?.status === "pending";
      const nowPending = next?.status === "pending";
      if (wasPending && prevClinicId && (!nowPending || prevClinicId !== nextClinicId)) {
        addMapField(acc.clinic, prevClinicId, "pendingCallbacks", -1);
      }
      if (nowPending && nextClinicId && (!wasPending || prevClinicId !== nextClinicId)) {
        addMapField(acc.clinic, nextClinicId, "pendingCallbacks", 1);
      }
      break;
    }

    case "contact_inquiries": {
      if (!prev && next) addField(acc.global, "totalEnquiries", 1);
      if (prev && !next) addField(acc.global, "totalEnquiries", -1);

      const wasPending = isPendingInquiry(prev);
      const nowPending = isPendingInquiry(next);
      if (wasPending && !nowPending) addField(acc.global, "pendingEnquiries", -1);
      if (!wasPending && nowPending) addField(acc.global, "pendingEnquiries", 1);
      break;
    }

    default:
      break;
  }
}

function buildIncrementPayload(bucket: Record<string, number>, nowIso: string): Record<string, unknown> | null {
  const payload: Record<string, unknown> = {};
  let hasDelta = false;
  for (const [k, v] of Object.entries(bucket)) {
    if (v !== 0) {
      payload[k] = FieldValue.increment(v);
      hasDelta = true;
    }
  }
  if (!hasDelta) return null;
  payload.updatedAt = nowIso;
  return payload;
}

export function applyCounterDeltasToBatch(
  fsDb: Firestore,
  batch: WriteBatch,
  acc: CounterDeltaAccumulator
): number {
  const nowIso = new Date().toISOString();
  let ops = 0;

  const globalPayload = buildIncrementPayload(acc.global, nowIso);
  if (globalPayload) {
    batch.set(fsDb.collection(STATS_COLLECTION).doc("global"), globalPayload, { merge: true });
    ops += 1;
  }

  for (const [dateKey, bucket] of acc.daily.entries()) {
    const payload = buildIncrementPayload(bucket, nowIso);
    if (payload) {
      batch.set(fsDb.collection(STATS_COLLECTION).doc(`daily_${dateKey}`), payload, {
        merge: true,
      });
      ops += 1;
    }
  }

  for (const [clinicId, bucket] of acc.clinic.entries()) {
    const payload = buildIncrementPayload(bucket, nowIso);
    if (payload) {
      batch.set(fsDb.collection(STATS_COLLECTION).doc(`clinic_${clinicId}`), payload, {
        merge: true,
      });
      ops += 1;
    }
  }

  for (const [key, bucket] of acc.clinicDaily.entries()) {
    const payload = buildIncrementPayload(bucket, nowIso);
    if (payload) {
      batch.set(fsDb.collection(STATS_COLLECTION).doc(`clinic_daily_${key}`), payload, {
        merge: true,
      });
      ops += 1;
    }
  }

  return ops;
}

export interface ScalableAdminStats {
  global: {
    totalClinics: number;
    totalDoctors: number;
    totalPatients: number;
    totalAppointments: number;
    totalFollowups: number;
    totalEnquiries: number;
    pendingEnquiries: number;
  };
  today: {
    appointments: number;
    followups: number;
  };
  perClinic: Record<
    string,
    {
      doctors: number;
      patients: number;
      appointments: number;
      followups: number;
      followupsToday: number;
    }
  >;
}

function asNonNegative(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/**
 * One-time automatic backfill using Firestore's native `.count().get()` aggregation
 * (1 read per 1,000 index entries — never downloads full patient/appointment docs).
 */
export async function backfillAllPlatformCounters(
  fsDb: Firestore,
  clinicIds: string[],
  todayIst: string
): Promise<ScalableAdminStats> {
  const nowIso = new Date().toISOString();

  const [
    clinicsCount,
    patientsCount,
    appointmentsCount,
    followupsCount,
    enquiriesCount,
    pendingEnquiriesCount,
    apptsTodaySnap,
    followupsTodaySnap,
    activeDoctorsSnap,
  ] = await Promise.all([
    fsDb.collection("clinics").count().get(),
    fsDb.collection("patients").count().get(),
    fsDb.collection("appointments").count().get(),
    fsDb.collection("followups").count().get(),
    fsDb.collection("contact_inquiries").count().get(),
    fsDb.collection("contact_inquiries").where("status", "!=", "closed").count().get(),
    fsDb
      .collection("appointments")
      .where("appointment_date", "==", todayIst)
      .select("status")
      .get(),
    fsDb
      .collection("followups")
      .where("followup_date", "==", todayIst)
      .select("clinic_id", "status")
      .get(),
    fsDb
      .collection("doctors")
      .where("is_active", "==", true)
      .select("clinic_id")
      .get(),
  ]);

  const apptsTodayCount = apptsTodaySnap.docs.filter((d) => {
    const status = d.data().status;
    return status !== "cancelled" && status !== "rejected";
  }).length;

  const followupsTodayByClinic = new Map<string, number>();
  let followupsTodayTotal = 0;
  for (const d of followupsTodaySnap.docs) {
    const data = d.data();
    if (data.status === "cancelled") continue;
    followupsTodayTotal += 1;
    const cid = typeof data.clinic_id === "string" ? data.clinic_id : "";
    if (cid) {
      followupsTodayByClinic.set(cid, (followupsTodayByClinic.get(cid) ?? 0) + 1);
    }
  }

  const activeDoctorsByClinic = new Map<string, number>();
  for (const d of activeDoctorsSnap.docs) {
    const cid = typeof d.data().clinic_id === "string" ? d.data().clinic_id : "";
    if (cid) {
      activeDoctorsByClinic.set(cid, (activeDoctorsByClinic.get(cid) ?? 0) + 1);
    }
  }

  const global = {
    totalClinics: clinicsCount.data().count,
    totalDoctors: activeDoctorsSnap.size,
    totalPatients: patientsCount.data().count,
    totalAppointments: appointmentsCount.data().count,
    totalFollowups: followupsCount.data().count,
    totalEnquiries: enquiriesCount.data().count,
    pendingEnquiries: pendingEnquiriesCount.data().count,
  };

  const today = {
    appointments: apptsTodayCount,
    followups: followupsTodayTotal,
  };

  const perClinic: ScalableAdminStats["perClinic"] = {};
  const batch = fsDb.batch();

  batch.set(
    fsDb.collection(STATS_COLLECTION).doc("global"),
    { ...global, bootstrapped: true, updatedAt: nowIso },
    { merge: true }
  );
  batch.set(
    fsDb.collection(STATS_COLLECTION).doc(`daily_${todayIst}`),
    { ...today, updatedAt: nowIso },
    { merge: true }
  );

  await Promise.all(
    clinicIds.map(async (cid) => {
      const [ptsCnt, apptsCnt, fuCnt] = await Promise.all([
        fsDb.collection("clinic_patients").where("clinic_id", "==", cid).count().get(),
        fsDb.collection("appointments").where("clinic_id", "==", cid).count().get(),
        fsDb.collection("followups").where("clinic_id", "==", cid).count().get(),
      ]);

      perClinic[cid] = {
        doctors: activeDoctorsByClinic.get(cid) ?? 0,
        patients: ptsCnt.data().count,
        appointments: apptsCnt.data().count,
        followups: fuCnt.data().count,
        followupsToday: followupsTodayByClinic.get(cid) ?? 0,
      };

      batch.set(
        fsDb.collection(STATS_COLLECTION).doc(`clinic_${cid}`),
        {
          doctors: perClinic[cid].doctors,
          patients: perClinic[cid].patients,
          appointments: perClinic[cid].appointments,
          followups: perClinic[cid].followups,
          updatedAt: nowIso,
        },
        { merge: true }
      );
      batch.set(
        fsDb.collection(STATS_COLLECTION).doc(`clinic_daily_${cid}_${todayIst}`),
        {
          followups: perClinic[cid].followupsToday,
          updatedAt: nowIso,
        },
        { merge: true }
      );
    })
  );

  await batch.commit();
  return { global, today, perClinic };
}

/**
 * Reads pre-aggregated counter docs in ONE batched `getAll()` call.
 * Cost: 2 docs + 2 docs per clinic — ZERO patient/appointment/followup scans!
 */
export async function loadScalableAdminStats(
  fsDb: Firestore,
  clinicIds: string[]
): Promise<ScalableAdminStats> {
  const todayIst = getIstTodayKey();
  const refs = [
    fsDb.collection(STATS_COLLECTION).doc("global"),
    fsDb.collection(STATS_COLLECTION).doc(`daily_${todayIst}`),
    ...clinicIds.map((cid) => fsDb.collection(STATS_COLLECTION).doc(`clinic_${cid}`)),
    ...clinicIds.map((cid) =>
      fsDb.collection(STATS_COLLECTION).doc(`clinic_daily_${cid}_${todayIst}`)
    ),
  ];

  const snaps = await fsDb.getAll(...refs);
  const globalSnap = snaps[0];
  const globalData = globalSnap.exists ? globalSnap.data() : null;

  if (!globalData || globalData.bootstrapped !== true) {
    return backfillAllPlatformCounters(fsDb, clinicIds, todayIst);
  }

  const todayData = snaps[1].exists ? snaps[1].data() : null;
  const perClinic: ScalableAdminStats["perClinic"] = {};

  clinicIds.forEach((cid, i) => {
    const cData = snaps[2 + i]?.exists ? snaps[2 + i].data() : null;
    const cdData = snaps[2 + clinicIds.length + i]?.exists
      ? snaps[2 + clinicIds.length + i].data()
      : null;

    perClinic[cid] = {
      doctors: asNonNegative(cData?.doctors),
      patients: asNonNegative(cData?.patients),
      appointments: asNonNegative(cData?.appointments),
      followups: asNonNegative(cData?.followups),
      followupsToday: asNonNegative(cdData?.followups),
    };
  });

  let totalDoctors = asNonNegative(globalData.totalDoctors);
  if (globalData.totalDoctors === undefined) {
    const docsCountSnap = await fsDb
      .collection("doctors")
      .where("is_active", "==", true)
      .count()
      .get();
    totalDoctors = docsCountSnap.data().count;
    await fsDb
      .collection(STATS_COLLECTION)
      .doc("global")
      .set({ totalDoctors, updatedAt: new Date().toISOString() }, { merge: true });
  }

  return {
    global: {
      totalClinics: asNonNegative(globalData.totalClinics),
      totalDoctors,
      totalPatients: asNonNegative(globalData.totalPatients),
      totalAppointments: asNonNegative(globalData.totalAppointments),
      totalFollowups: asNonNegative(globalData.totalFollowups),
      totalEnquiries: asNonNegative(globalData.totalEnquiries),
      pendingEnquiries: asNonNegative(globalData.pendingEnquiries),
    },
    today: {
      appointments: asNonNegative(todayData?.appointments),
      followups: asNonNegative(todayData?.followups),
    },
    perClinic,
  };
}

export interface ScalableClinicDashboardStats {
  doctors: number;
  patients: number;
  appointments: number;
  followups: number;
  completedAppointments: number;
  pendingOnlineRequests: number;
  pendingPhysicalRequests: number;
  pendingCallbacks: number;
  fuUpcoming: number;
  fuReminderSent: number;
  fuPatientResponded: number;
  fuAppointmentBooked: number;
  fuCompleted: number;
  fuOverdue: number;
  dailyTrend: Array<{
    fullDate: string;
    date: string;
    appointments: number;
    followups: number;
    followupsPending: number;
  }>;
}

/**
 * One-time per-clinic counter bootstrap using single-field clinic_id queries
 * (no composite indexes required). After this single run, `/api/clinic/overview`
 * reads only the pre-aggregated `platform_stats` counter docs.
 */
async function backfillClinicDashboardStats(
  fsDb: Firestore,
  clinicId: string,
  trendDates: string[]
): Promise<ScalableClinicDashboardStats> {
  const nowIso = new Date().toISOString();
  const [docsSnap, linksCnt, apptsSnap, fuSnap, cbSnap] = await Promise.all([
    fsDb.collection("doctors").where("clinic_id", "==", clinicId).select("is_active").get(),
    fsDb.collection("clinic_patients").where("clinic_id", "==", clinicId).count().get(),
    fsDb
      .collection("appointments")
      .where("clinic_id", "==", clinicId)
      .select("appointment_date", "status", "consultation_mode", "appointment_type")
      .get(),
    fsDb
      .collection("followups")
      .where("clinic_id", "==", clinicId)
      .select("followup_date", "status")
      .get(),
    fsDb.collection("callback_requests").where("clinic_id", "==", clinicId).select("status").get(),
  ]);

  const doctors = docsSnap.docs.filter((d) => d.data().is_active !== false).length;
  const patients = linksCnt.data().count;

  let completedAppointments = 0;
  let pendingOnlineRequests = 0;
  let pendingPhysicalRequests = 0;
  const dailyAppts = new Map<string, number>();

  for (const doc of apptsSnap.docs) {
    const a = doc.data();
    const isOnline =
      a.consultation_mode === "online_audio" ||
      a.consultation_mode === "online_video" ||
      a.appointment_type === "teleconsult";
    if (a.status === "completed") completedAppointments += 1;
    if (a.status === "requested") {
      if (isOnline) pendingOnlineRequests += 1;
      else pendingPhysicalRequests += 1;
    }
    if (
      typeof a.appointment_date === "string" &&
      a.status !== "cancelled" &&
      a.status !== "rejected"
    ) {
      dailyAppts.set(a.appointment_date, (dailyAppts.get(a.appointment_date) ?? 0) + 1);
    }
  }

  let fuUpcoming = 0;
  let fuReminderSent = 0;
  let fuPatientResponded = 0;
  let fuAppointmentBooked = 0;
  let fuCompleted = 0;
  let fuOverdue = 0;
  const dailyFu = new Map<string, number>();
  const dailyFuPending = new Map<string, number>();

  for (const doc of fuSnap.docs) {
    const f = doc.data();
    switch (f.status) {
      case "upcoming":
        fuUpcoming += 1;
        break;
      case "reminder_sent":
        fuReminderSent += 1;
        break;
      case "patient_responded":
        fuPatientResponded += 1;
        break;
      case "appointment_booked":
        fuAppointmentBooked += 1;
        break;
      case "completed":
        fuCompleted += 1;
        break;
      case "overdue":
        fuOverdue += 1;
        break;
    }
    if (typeof f.followup_date === "string" && f.status !== "cancelled") {
      dailyFu.set(f.followup_date, (dailyFu.get(f.followup_date) ?? 0) + 1);
      if (f.status !== "completed") {
        dailyFuPending.set(f.followup_date, (dailyFuPending.get(f.followup_date) ?? 0) + 1);
      }
    }
  }

  const pendingCallbacks = cbSnap.docs.filter((d) => d.data().status === "pending").length;

  const batch = fsDb.batch();
  batch.set(
    fsDb.collection(STATS_COLLECTION).doc(`clinic_${clinicId}`),
    {
      doctors,
      patients,
      appointments: apptsSnap.size,
      followups: fuSnap.size,
      completedAppointments,
      pendingOnlineRequests,
      pendingPhysicalRequests,
      pendingCallbacks,
      fu_upcoming: fuUpcoming,
      fu_reminder_sent: fuReminderSent,
      fu_patient_responded: fuPatientResponded,
      fu_appointment_booked: fuAppointmentBooked,
      fu_completed: fuCompleted,
      fu_overdue: fuOverdue,
      detailBootstrapped: true,
      updatedAt: nowIso,
    },
    { merge: true }
  );

  const dailyTrend = trendDates.map((fullDate) => {
    const appointments = dailyAppts.get(fullDate) ?? 0;
    const followups = dailyFu.get(fullDate) ?? 0;
    const followupsPending = dailyFuPending.get(fullDate) ?? 0;
    batch.set(
      fsDb.collection(STATS_COLLECTION).doc(`clinic_daily_${clinicId}_${fullDate}`),
      { appointments, followups, followupsPending, updatedAt: nowIso },
      { merge: true }
    );
    return {
      fullDate,
      date: fullDate.slice(5),
      appointments,
      followups,
      followupsPending,
    };
  });

  await batch.commit();

  return {
    doctors,
    patients,
    appointments: apptsSnap.size,
    followups: fuSnap.size,
    completedAppointments,
    pendingOnlineRequests,
    pendingPhysicalRequests,
    pendingCallbacks,
    fuUpcoming,
    fuReminderSent,
    fuPatientResponded,
    fuAppointmentBooked,
    fuCompleted,
    fuOverdue,
    dailyTrend,
  };
}

/**
 * Shared read path for a single clinic's dashboard stats (identical counter
 * docs used by the Super Admin overview!).
 * Cost: 1 clinic stats doc + 7 daily docs in ONE `getAll()` call.
 */
export async function loadScalableClinicDashboardStats(
  fsDb: Firestore,
  clinicId: string,
  trendDates: string[]
): Promise<ScalableClinicDashboardStats> {
  const refs = [
    fsDb.collection(STATS_COLLECTION).doc(`clinic_${clinicId}`),
    ...trendDates.map((d) =>
      fsDb.collection(STATS_COLLECTION).doc(`clinic_daily_${clinicId}_${d}`)
    ),
  ];

  const snaps = await fsDb.getAll(...refs);
  const cData = snaps[0]?.exists ? snaps[0].data() : null;

  if (!cData || cData.detailBootstrapped !== true) {
    return backfillClinicDashboardStats(fsDb, clinicId, trendDates);
  }

  const dailyTrend = trendDates.map((fullDate, idx) => {
    const dData = snaps[1 + idx]?.exists ? snaps[1 + idx].data() : null;
    return {
      fullDate,
      date: fullDate.slice(5),
      appointments: asNonNegative(dData?.appointments),
      followups: asNonNegative(dData?.followups),
      followupsPending: asNonNegative(dData?.followupsPending),
    };
  });

  return {
    doctors: asNonNegative(cData.doctors),
    patients: asNonNegative(cData.patients),
    appointments: asNonNegative(cData.appointments),
    followups: asNonNegative(cData.followups),
    completedAppointments: asNonNegative(cData.completedAppointments),
    pendingOnlineRequests: asNonNegative(cData.pendingOnlineRequests),
    pendingPhysicalRequests: asNonNegative(cData.pendingPhysicalRequests),
    pendingCallbacks: asNonNegative(cData.pendingCallbacks),
    fuUpcoming: asNonNegative(cData.fu_upcoming),
    fuReminderSent: asNonNegative(cData.fu_reminder_sent),
    fuPatientResponded: asNonNegative(cData.fu_patient_responded),
    fuAppointmentBooked: asNonNegative(cData.fu_appointment_booked),
    fuCompleted: asNonNegative(cData.fu_completed),
    fuOverdue: asNonNegative(cData.fu_overdue),
    dailyTrend,
  };
}
