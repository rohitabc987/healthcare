import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId, generateShortId } from "@/lib/auth/crypto";
import {
  assertRole,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
import { APP_BRAND } from "@/lib/constants";
import { getServerConfig } from "@/lib/env";
import { getFirebaseAdminDb } from "@/lib/firebase/admin";
import { invalidateClinicCache } from "@/lib/cache/server-cache";
import { getCachedClinicPatients } from "@/lib/cache/server-loaders";
import { commitStore, flushPilotDb, getStore, hydratePilotDb } from "@/lib/repositories";
import { chunkForInQuery, setScopedCollection } from "@/lib/repositories/firestore-sync";
import { recordAuditLog } from "@/lib/services/audit";
import { scheduleFollowupWithReminder } from "@/lib/services/operations";
import {
  buildClinicSearchTokens,
  buildPatientSearchTokens,
  sanitizePatientForClinic,
} from "@/lib/services/patient-identity";
import { sendClinicWhatsAppMessage } from "@/lib/services/whatsapp";
import { buildWelcomeMessage } from "@/lib/services/whatsapp-bot";
import { normalizePhone, todayIsoDate } from "@/lib/utils";

const createPatientSchema = z.object({
  fullName: z.string().min(2).max(120),
  phone: z.string().min(10).max(20),
  age: z.number().int().min(0).max(130).optional().nullable(),
  gender: z.enum(["male", "female", "other", "prefer_not_to_say"]).optional().nullable(),
  email: z.string().email().optional().or(z.literal("")),
  city: z.string().max(60).optional(),
  consultationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  doctorId: z.string().optional(),
  nextFollowupDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  administrativeNotes: z.string().max(500).optional(),
  whatsappConsentGranted: z.boolean().default(true),
});

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    if (url.searchParams.get("refresh") === "1") {
      invalidateClinicCache(clinicId);
    }

    const allPatients = await getCachedClinicPatients(clinicId);
    const patients = q
      ? allPatients.filter((p) =>
          `${p.full_name} ${p.phone} ${p.health_id || ""} ${p.clinic_patient_code}`
            .toLowerCase()
            .includes(q)
        )
      : allPatients;

    return NextResponse.json({ patients });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);

    const parsed = createPatientSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid patient details.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const phone = normalizePhone(parsed.data.phone);
    let nextSeq = 1;

    if (getServerConfig().appMode === "production") {
      // Targeted indexed reads ONLY (~3–5 reads total instead of full-collection scans!)
      const fsDb = getFirebaseAdminDb();
      const [clinicDoc, doctorsSnap, matchingPatientsSnap, statsDoc] = await Promise.all([
        fsDb.collection("clinics").doc(clinicId).get(),
        fsDb.collection("doctors").where("clinic_id", "==", clinicId).get(),
        fsDb.collection("patients").where("phone", "==", phone).get(),
        fsDb.collection("platform_stats").doc(`clinic_${clinicId}`).get(),
      ]);

      const matchedPatients = matchingPatientsSnap.docs.map((d) => ({
        ...d.data(),
        id: d.id,
      }));
      const matchedPatientIds = matchedPatients.map((p) => String(p.id));

      const linkRows: Array<Record<string, unknown>> = [];
      for (const chunk of chunkForInQuery(matchedPatientIds)) {
        const snap = await fsDb
          .collection("clinic_patients")
          .where("clinic_id", "==", clinicId)
          .where("patient_id", "in", chunk)
          .get();
        for (const d of snap.docs) {
          linkRows.push({ ...d.data(), id: d.id });
        }
      }

      setScopedCollection(
        "clinics",
        clinicDoc.exists ? [{ ...clinicDoc.data(), id: clinicDoc.id }] : []
      );
      setScopedCollection(
        "doctors",
        doctorsSnap.docs.map((d) => ({ ...d.data(), id: d.id }))
      );
      setScopedCollection("patients", matchedPatients);
      setScopedCollection("clinic_patients", linkRows);
      setScopedCollection("patient_consents", []);
      setScopedCollection("followups", []);
      setScopedCollection("followup_reminders", []);
      setScopedCollection("conversations", []);
      setScopedCollection("messages", []);
      setScopedCollection("audit_logs", []);

      const statsCount = Number(statsDoc.data()?.patients ?? 0);
      nextSeq = (Number.isFinite(statsCount) && statsCount >= 0 ? statsCount : 0) + 1;
    } else {
      await hydratePilotDb([
        "clinics",
        "doctors",
        "patients",
        "clinic_patients",
        "patient_consents",
        "appointments",
        "followups",
        "followup_reminders",
        "conversations",
        "messages",
      ]);
    }

    const db = getStore();
    const clinic = db.clinics.find((c) => c.id === clinicId);
    if (!clinic) {
      return NextResponse.json({ error: "Clinic not found." }, { status: 404 });
    }

    // Check duplicate ONLY inside this clinic (never auto-merge across clinics)
    const duplicate = db.clinic_patients.find((cp) => {
      if (cp.clinic_id !== clinicId) return false;
      const pat = db.patients.find((p) => p.id === cp.patient_id);
      return pat && normalizePhone(pat.phone) === phone;
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "A patient with this phone number is already registered at this clinic." },
        { status: 409 }
      );
    }

    const nowIso = new Date().toISOString();
    const patientId = generateShortId(8);
    if (getServerConfig().appMode !== "production") {
      nextSeq = db.clinic_patients.filter((cp) => cp.clinic_id === clinicId).length + 1;
    }
    const prefix = clinic.clinic_code.slice(0, 3).toUpperCase();
    const clinicPatientCode = `${prefix}-${String(nextSeq).padStart(4, "0")}`;
    const healthId = `NVG-${patientId.slice(0, 4)}-${patientId.slice(4)}`;
    const fullName = parsed.data.fullName.trim();
    const searchTokens = buildPatientSearchTokens({
      fullName,
      phone,
      healthId,
      clinicPatientCode,
    });
    const clinicSearchTokens = buildClinicSearchTokens(clinicId, searchTokens);

    const patient = {
      id: patientId,
      health_id: healthId,
      user_id: null,
      full_name: fullName,
      phone,
      age: parsed.data.age ?? null,
      date_of_birth: null,
      gender: parsed.data.gender ?? null,
      email: parsed.data.email?.trim() || null,
      city: parsed.data.city?.trim() || clinic.city,
      clinic_ids: [clinicId],
      search_tokens: searchTokens,
      clinic_search_tokens: clinicSearchTokens,
      is_demo: Boolean(clinic.is_demo),
      created_at: nowIso,
      updated_at: nowIso,
    };
    db.patients.unshift(patient);

    const clinicPatient = {
      id: generateId(),
      clinic_id: clinicId,
      patient_id: patientId,
      clinic_patient_code: clinicPatientCode,
      registered_via: "manual" as const,
      onboarding_state: "confirmed" as const,
      last_visit_at: null,
      administrative_notes: parsed.data.administrativeNotes?.trim() || null,
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    };
    db.clinic_patients.unshift(clinicPatient);

    db.patient_consents.push({
      id: generateId(),
      clinic_id: clinicId,
      patient_id: patientId,
      channel: "whatsapp",
      status: parsed.data.whatsappConsentGranted ? "granted" : "pending",
      consent_version: APP_BRAND.consentVersion,
      source: "clinic_registration",
      granted_at: parsed.data.whatsappConsentGranted ? nowIso : null,
      withdrawn_at: null,
      updated_at: nowIso,
    });

    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId,
      action: "patient.created",
      entityType: "patient",
      entityId: patientId,
    });

    // Automatically create follow-up record + 1-day & due-date reminders when date provided
    const doctor =
      (parsed.data.doctorId
        ? db.doctors.find(
            (d) => d.id === parsed.data.doctorId && d.clinic_id === clinicId
          )
        : undefined) || db.doctors.find((d) => d.clinic_id === clinicId);

    const followupDate = parsed.data.nextFollowupDate?.trim() || "";
    let followup = null;
    if (followupDate && doctor) {
      followup = scheduleFollowupWithReminder({
        clinicId,
        patientId,
        doctorId: doctor.id,
        followupDate,
        reasonSummary: `Scheduled follow-up (visit ${parsed.data.consultationDate || todayIsoDate()})`,
        createdBy: session.userId,
        isDemo: clinic.is_demo,
      });
    }

    // Trigger WhatsApp Welcome Message if consent exists; else return clear manual instruction
    let welcomeStatus: "sent" | "skipped_no_consent" | "failed" = "skipped_no_consent";
    let manualOnboardingInstruction: string | null = null;

    if (parsed.data.whatsappConsentGranted) {
      const welcomeBody = buildWelcomeMessage({
        patientName: patient.full_name,
        doctorName: doctor?.full_name || "your doctor",
        clinicName: clinic.name,
        followupDate: followupDate || "to be scheduled",
      });
      try {
        await sendClinicWhatsAppMessage({
          clinicId,
          patientId,
          senderUserId: session.userId,
          senderRole: session.role,
          messageType: "template",
          templateName: "clinic_association_confirm",
          templateParams: [clinic.name, clinic.city],
          body: welcomeBody,
          forceDemo: clinic.is_demo,
        });
        welcomeStatus = "sent";
      } catch {
        welcomeStatus = "failed";
        manualOnboardingInstruction = `Ask ${patient.full_name} to scan the clinic QR code (${clinic.clinic_code}) or send "Hello ${APP_BRAND.name} ${clinic.clinic_code}" on WhatsApp.`;
      }
    } else {
      manualOnboardingInstruction = `WhatsApp consent was not granted. Ask ${patient.full_name} to opt in manually by scanning the clinic QR code (${clinic.clinic_code}) at reception.`;
    }

    commitStore();
    await flushPilotDb([
      "patients",
      "clinic_patients",
      "patient_consents",
      "followups",
      "followup_reminders",
      "conversations",
      "messages",
      "audit_logs",
    ]);
    return NextResponse.json(
      {
        patient: sanitizePatientForClinic(patient as unknown as Record<string, unknown>),
        clinicPatient,
        followup,
        welcomeStatus,
        manualOnboardingInstruction,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
