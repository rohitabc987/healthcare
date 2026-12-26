import { canViewClinicalRecords } from "@/lib/auth/guards";
import { getServerConfig } from "@/lib/env";
import { getFirebaseAdminDb } from "@/lib/firebase/admin";
import { getStore } from "@/lib/repositories";
import { sanitizePatientForClinic } from "@/lib/services/patient-identity";
import type { AppointmentStatus, FollowupStatus, UserRole } from "@/lib/constants";
import { CACHE_TAGS, cachedServerRead } from "./server-cache";

export interface CachedPatientRow {
  id: string;
  health_id: string | null;
  full_name: string;
  phone: string;
  age: number | null;
  gender: string | null;
  clinic_patient_code: string;
  registered_via: string;
  whatsapp_consent: string;
  appointment_count: number;
  pending_followups: number;
  created_at: string;
}

export interface CachedDoctorOption {
  id: string;
  full_name: string;
}

export interface CachedAppointmentRow {
  id: string;
  patient_name: string;
  doctor_name: string;
  appointment_date: string;
  start_time: string;
  end_time: string;
  appointment_type: string;
  consultation_mode?: string;
  reason?: string | null;
  status: AppointmentStatus;
  notes: string | null;
}

export interface CachedCallbackRow {
  id: string;
  patient_name: string;
  patient_phone: string;
  preferred_time: string;
  status: "pending" | "completed" | "cancelled";
}

export interface CachedFollowupRow {
  id: string;
  patient_name: string;
  doctor_name: string;
  followup_date: string;
  reason_summary: string;
  clinical_note: string | null;
  status: FollowupStatus;
  reminder_status: string;
}

async function fetchClinicDoctorsRaw(clinicId: string): Promise<CachedDoctorOption[]> {
  if (getServerConfig().appMode !== "production") {
    return getStore()
      .doctors.filter((d) => d.clinic_id === clinicId && d.is_active)
      .map((d) => ({ id: d.id, full_name: d.full_name }));
  }

  const snap = await getFirebaseAdminDb()
    .collection("doctors")
    .where("clinic_id", "==", clinicId)
    .get();
  return snap.docs
    .map((doc) => ({ id: doc.id, ...(doc.data() as { full_name?: string; is_active?: boolean }) }))
    .filter((d) => d.is_active !== false)
    .map((d) => ({ id: d.id, full_name: d.full_name || "Doctor" }));
}

async function fetchClinicPatientsRaw(clinicId: string): Promise<CachedPatientRow[]> {
  if (getServerConfig().appMode !== "production") {
    const db = getStore();
    return db.clinic_patients
      .filter((cp) => cp.clinic_id === clinicId && cp.is_active)
      .map((cp) => {
        const patient = db.patients.find((p) => p.id === cp.patient_id);
        if (!patient) return null;
        const safe = sanitizePatientForClinic(patient as unknown as Record<string, unknown>);
        const consent = db.patient_consents.find(
          (pc) => pc.clinic_id === clinicId && pc.patient_id === patient.id && pc.channel === "whatsapp"
        );
        const row: CachedPatientRow = {
          id: patient.id,
          health_id: (safe.health_id as string | undefined) ?? null,
          full_name: patient.full_name,
          phone: patient.phone,
          age: patient.age,
          gender: patient.gender,
          clinic_patient_code: cp.clinic_patient_code,
          registered_via: cp.registered_via,
          whatsapp_consent: consent?.status ?? "pending",
          appointment_count: db.appointments.filter(
            (a) => a.clinic_id === clinicId && a.patient_id === patient.id
          ).length,
          pending_followups: db.followups.filter(
            (f) =>
              f.clinic_id === clinicId &&
              f.patient_id === patient.id &&
              ["upcoming", "reminder_sent", "patient_responded", "overdue"].includes(f.status)
          ).length,
          created_at: patient.created_at,
        };
        return row;
      })
      .filter((x): x is CachedPatientRow => x !== null)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  const fsDb = getFirebaseAdminDb();
  const [linksSnap, consentsSnap, followupsSnap] = await Promise.all([
    fsDb.collection("clinic_patients").where("clinic_id", "==", clinicId).get(),
    fsDb.collection("patient_consents").where("clinic_id", "==", clinicId).get(),
    fsDb.collection("followups").where("clinic_id", "==", clinicId).get(),
  ]);

  const activeLinks: Array<Record<string, unknown>> = linksSnap.docs
    .map((d): Record<string, unknown> => ({ id: d.id, ...(d.data() as Record<string, unknown>) }))
    .filter((cp) => cp.is_active !== false);

  const patientIds = activeLinks
    .map((cp) => String(cp.patient_id || ""))
    .filter(Boolean);

  // Batch fetch ONLY this clinic's patient documents (no full-table scan!)
  const patientMap = new Map<string, Record<string, unknown>>();
  for (let i = 0; i < patientIds.length; i += 30) {
    const chunk = patientIds.slice(i, i + 30);
    const docs = await fsDb.getAll(...chunk.map((pid) => fsDb.collection("patients").doc(pid)));
    for (const doc of docs) {
      if (doc.exists) {
        patientMap.set(doc.id, { id: doc.id, ...(doc.data() as Record<string, unknown>) });
      }
    }
  }

  const consentByPatient = new Map<string, string>();
  for (const d of consentsSnap.docs) {
    const data = d.data() as { patient_id?: string; channel?: string; status?: string };
    if (data.channel === "whatsapp" && data.patient_id) {
      consentByPatient.set(data.patient_id, data.status || "pending");
    }
  }

  const pendingFuByPatient = new Map<string, number>();
  for (const d of followupsSnap.docs) {
    const data = d.data() as { patient_id?: string; status?: string };
    if (
      data.patient_id &&
      ["upcoming", "reminder_sent", "patient_responded", "overdue"].includes(data.status || "")
    ) {
      pendingFuByPatient.set(data.patient_id, (pendingFuByPatient.get(data.patient_id) || 0) + 1);
    }
  }

  return activeLinks
    .map((cp) => {
      const pid = String(cp.patient_id || "");
      const pat = patientMap.get(pid);
      if (!pat) return null;
      const safe = sanitizePatientForClinic(pat);
      const row: CachedPatientRow = {
        id: pid,
        health_id: (safe.health_id as string | undefined) ?? null,
        full_name: String(safe.full_name || "Patient"),
        phone: String(safe.phone || ""),
        age: typeof safe.age === "number" ? safe.age : null,
        gender: (safe.gender as string | undefined) ?? null,
        clinic_patient_code: String(cp.clinic_patient_code || ""),
        registered_via: String(cp.registered_via || "manual"),
        whatsapp_consent: consentByPatient.get(pid) || "pending",
        appointment_count: 0,
        pending_followups: pendingFuByPatient.get(pid) || 0,
        created_at: String(safe.created_at || cp.created_at || ""),
      };
      return row;
    })
    .filter((x): x is CachedPatientRow => x !== null)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

async function fetchClinicAppointmentsRaw(clinicId: string): Promise<{
  appointments: CachedAppointmentRow[];
  callbacks: CachedCallbackRow[];
}> {
  if (getServerConfig().appMode !== "production") {
    const db = getStore();
    return {
      appointments: db.appointments
        .filter((a) => a.clinic_id === clinicId)
        .map((a) => ({
          id: a.id,
          patient_name: db.patients.find((p) => p.id === a.patient_id)?.full_name ?? "Patient",
          doctor_name: db.doctors.find((d) => d.id === a.doctor_id)?.full_name ?? "Doctor",
          appointment_date: a.appointment_date,
          start_time: a.start_time,
          end_time: a.end_time,
          appointment_type: a.appointment_type,
          consultation_mode: a.consultation_mode,
          reason: a.reason ?? null,
          status: a.status,
          notes: a.notes,
        }))
        .sort((a, b) => b.appointment_date.localeCompare(a.appointment_date)),
      callbacks: db.callback_requests
        .filter((cb) => cb.clinic_id === clinicId)
        .map((cb) => {
          const p = db.patients.find((x) => x.id === cb.patient_id);
          return {
            id: cb.id,
            patient_name: p?.full_name ?? "Patient",
            patient_phone: p?.phone ?? "",
            preferred_time: cb.preferred_time,
            status: cb.status,
          };
        }),
    };
  }

  const fsDb = getFirebaseAdminDb();
  const [apptsSnap, cbSnap, doctors] = await Promise.all([
    fsDb.collection("appointments").where("clinic_id", "==", clinicId).get(),
    fsDb.collection("callback_requests").where("clinic_id", "==", clinicId).get(),
    fetchClinicDoctorsRaw(clinicId),
  ]);

  const docMap = new Map(doctors.map((d) => [d.id, d.full_name]));
  const neededPatientIds = [
    ...new Set([
      ...apptsSnap.docs
        .map((doc) => String(doc.data().patient_id || ""))
        .filter(Boolean),
      ...cbSnap.docs
        .filter((doc) => doc.data().status === "pending")
        .map((doc) => String(doc.data().patient_id || ""))
        .filter(Boolean),
    ]),
  ];
  const patMap = new Map<string, { full_name: string; phone: string }>();
  for (let i = 0; i < neededPatientIds.length; i += 30) {
    const chunk = neededPatientIds.slice(i, i + 30);
    const docs = await fsDb.getAll(...chunk.map((pid) => fsDb.collection("patients").doc(pid)));
    for (const d of docs) {
      if (d.exists) {
        const data = d.data();
        patMap.set(d.id, {
          full_name: String(data?.full_name || "Patient"),
          phone: String(data?.phone || ""),
        });
      }
    }
  }

  return {
    appointments: apptsSnap.docs
      .map((doc) => {
        const a = doc.data() as Record<string, unknown>;
        return {
          id: doc.id,
          patient_name: patMap.get(String(a.patient_id || ""))?.full_name ?? "Patient",
          doctor_name: docMap.get(String(a.doctor_id || "")) ?? "Doctor",
          appointment_date: String(a.appointment_date || ""),
          start_time: String(a.start_time || ""),
          end_time: String(a.end_time || ""),
          appointment_type: String(a.appointment_type || "consultation"),
          consultation_mode: a.consultation_mode ? String(a.consultation_mode) : undefined,
          reason: a.reason ? String(a.reason) : null,
          status: (a.status as AppointmentStatus) || "requested",
          notes: a.notes ? String(a.notes) : null,
        };
      })
      .sort((a, b) => b.appointment_date.localeCompare(a.appointment_date)),
    callbacks: cbSnap.docs
      .filter((doc) => doc.data().status === "pending")
      .map((doc) => {
        const cb = doc.data() as Record<string, unknown>;
        const pat = patMap.get(String(cb.patient_id || ""));
        return {
          id: doc.id,
          patient_name: pat?.full_name ?? "Patient",
          patient_phone: pat?.phone ?? "",
          preferred_time: String(cb.preferred_time || "Requested via WhatsApp"),
          status: "pending" as const,
        };
      }),
  };
}

async function fetchClinicFollowupsRaw(
  clinicId: string,
  includeClinical: boolean
): Promise<CachedFollowupRow[]> {
  if (getServerConfig().appMode !== "production") {
    const db = getStore();
    return db.followups
      .filter((f) => f.clinic_id === clinicId)
      .map((f) => {
        const reminder = db.followup_reminders.find((r) => r.followup_id === f.id);
        return {
          id: f.id,
          patient_name: db.patients.find((p) => p.id === f.patient_id)?.full_name ?? "Patient",
          doctor_name: db.doctors.find((d) => d.id === f.doctor_id)?.full_name ?? "Doctor",
          followup_date: f.followup_date,
          reason_summary: f.reason_summary,
          clinical_note: includeClinical ? f.clinical_note : null,
          status: f.status,
          reminder_status: reminder?.status ?? "scheduled",
        };
      })
      .sort((a, b) => a.followup_date.localeCompare(b.followup_date));
  }

  const fsDb = getFirebaseAdminDb();
  const [fuSnap, remSnap, doctors] = await Promise.all([
    fsDb.collection("followups").where("clinic_id", "==", clinicId).get(),
    fsDb.collection("followup_reminders").where("clinic_id", "==", clinicId).get(),
    fetchClinicDoctorsRaw(clinicId),
  ]);

  const docMap = new Map(doctors.map((d) => [d.id, d.full_name]));
  const neededPatientIds = [
    ...new Set(
      fuSnap.docs
        .map((doc) => String(doc.data().patient_id || ""))
        .filter(Boolean)
    ),
  ];
  const patMap = new Map<string, string>();
  for (let i = 0; i < neededPatientIds.length; i += 30) {
    const chunk = neededPatientIds.slice(i, i + 30);
    const docs = await fsDb.getAll(...chunk.map((pid) => fsDb.collection("patients").doc(pid)));
    for (const d of docs) {
      if (d.exists) {
        patMap.set(d.id, String(d.data()?.full_name || "Patient"));
      }
    }
  }
  const remMap = new Map<string, string>();
  for (const d of remSnap.docs) {
    const r = d.data() as { followup_id?: string; status?: string };
    if (r.followup_id && !remMap.has(r.followup_id)) {
      remMap.set(r.followup_id, r.status || "scheduled");
    }
  }

  return fuSnap.docs
    .map((doc) => {
      const f = doc.data() as Record<string, unknown>;
      return {
        id: doc.id,
        patient_name: patMap.get(String(f.patient_id || "")) ?? "Patient",
        doctor_name: docMap.get(String(f.doctor_id || "")) ?? "Doctor",
        followup_date: String(f.followup_date || ""),
        reason_summary: String(f.reason_summary || ""),
        clinical_note: includeClinical && f.clinical_note ? String(f.clinical_note) : null,
        status: (f.status as FollowupStatus) || "upcoming",
        reminder_status: remMap.get(doc.id) || "scheduled",
      };
    })
    .sort((a, b) => a.followup_date.localeCompare(b.followup_date));
}

// ─── Tenant-isolated cached exports (auto-invalidated inside flushPilotDb!) ──

export const getCachedClinicDoctors = cachedServerRead(
  fetchClinicDoctorsRaw,
  ["clinic-doctors"],
  (clinicId) => [CACHE_TAGS.clinic(clinicId)],
  300
);

export const getCachedClinicPatients = cachedServerRead(
  fetchClinicPatientsRaw,
  ["clinic-patients"],
  (clinicId) => [CACHE_TAGS.clinic(clinicId)],
  120
);

export const getCachedClinicAppointments = cachedServerRead(
  fetchClinicAppointmentsRaw,
  ["clinic-appointments"],
  (clinicId) => [CACHE_TAGS.clinic(clinicId)],
  60
);

export const getCachedClinicFollowups = cachedServerRead(
  fetchClinicFollowupsRaw,
  ["clinic-followups"],
  (clinicId) => [CACHE_TAGS.clinic(clinicId)],
  60
);

export function getClinicFollowupsForRole(clinicId: string, role: UserRole) {
  return getCachedClinicFollowups(clinicId, canViewClinicalRecords(role));
}
