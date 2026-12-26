"use client";

import * as React from "react";
import { CalendarPlus, Check, ChevronDown, ChevronRight, Clock, Download, MessageSquare, Pencil, Plus, RefreshCw, Search, ShieldOff, ShieldCheck, X } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import type { CachedDoctorOption, CachedPatientRow } from "@/lib/cache/server-loaders";
import { formatDate, todayIsoDate, addDaysIsoDate } from "@/lib/utils";

const patientFormSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Please enter at least 2 characters for the patient's name.")
    .max(120, "Name is too long."),
  phone: z
    .string()
    .trim()
    .refine(
      (v) => v.replace(/\D/g, "").length >= 10 && v.replace(/\D/g, "").length <= 15,
      "Please enter a valid 10-digit mobile number."
    ),
  consultationDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Please choose a valid consultation date."),
  age: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || (Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 130),
      "Age must be a whole number between 0 and 130."
    ),
  email: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || z.string().email().safeParse(v).success,
      "Please enter a valid email address."
    ),
});

function Req() {
  return <span className="ml-0.5 text-rose-500">*</span>;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs font-medium text-rose-600">{message}</p>;
}

function ConsentMark({ status }: { status: string }) {
  if (status === "granted") {
    return (
      <span
        title="WhatsApp consent granted"
        aria-label="WhatsApp consent granted"
        className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200"
      >
        <Check className="h-2.5 w-2.5 stroke-[2.75]" aria-hidden="true" />
      </span>
    );
  }
  if (status === "withdrawn") {
    return (
      <span
        title="WhatsApp consent withdrawn"
        aria-label="WhatsApp consent withdrawn"
        className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600 ring-1 ring-rose-200"
      >
        <X className="h-2.5 w-2.5 stroke-[2.75]" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span
      title="WhatsApp consent pending"
      aria-label="WhatsApp consent pending"
      className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600 ring-1 ring-amber-200"
    >
      <Clock className="h-2.5 w-2.5" aria-hidden="true" />
    </span>
  );
}

interface PatientDetail {
  clinic?: { name: string; city: string } | null;
  patient: { id: string; health_id?: string | null; full_name: string; phone: string; age: number | null; gender: string | null; city: string | null; email: string | null };
  clinicPatient: { clinic_patient_code: string; registered_via: string; onboarding_state: string; administrative_notes: string | null };
  consents: Array<{ channel: string; status: string; updated_at: string }>;
  appointments: Array<{ id: string; appointment_date: string; start_time: string; doctor_name: string; status: string }>;
  followups: Array<{ id: string; followup_date: string; reason_summary: string; clinical_note: string | null; status: string; doctor_name: string }>;
  clinicalRecordsVisible: boolean;
}

export function PatientsClient({
  initialPatients,
  initialDoctors,
}: {
  initialPatients: CachedPatientRow[];
  initialDoctors: CachedDoctorOption[];
}) {
  const { showToast } = useToast();
  const [patients, setPatients] = React.useState<CachedPatientRow[]>(initialPatients);
  const [doctors, setDoctors] = React.useState<CachedDoctorOption[]>(initialDoctors);
  const [manualNotice, setManualNotice] = React.useState<string | null>(null);
  const [q, setQ] = React.useState("");
  const [showAdd, setShowAdd] = React.useState(false);
  const [showOptionalDetails, setShowOptionalDetails] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);
  const [formErrors, setFormErrors] = React.useState<Record<string, string>>({});
  const [detail, setDetail] = React.useState<PatientDetail | null>(null);
  const [editingDetail, setEditingDetail] = React.useState(false);
  const [savingEdit, setSavingEdit] = React.useState(false);
  const [editForm, setEditForm] = React.useState({
    fullName: "",
    phone: "",
    age: "",
    gender: "male",
    city: "",
    email: "",
    administrativeNotes: "",
  });
  const [addingFollowup, setAddingFollowup] = React.useState(false);
  const [quickFollowupPatient, setQuickFollowupPatient] =
    React.useState<CachedPatientRow | null>(null);
  const [savingFu, setSavingFu] = React.useState(false);
  const [sendingWaPrompt, setSendingWaPrompt] = React.useState(false);
  const [fuForm, setFuForm] = React.useState({
    doctorId: initialDoctors[0]?.id || "",
    followupDate: addDaysIsoDate(todayIsoDate(), 7),
    reasonSummary: "",
  });
  const [form, setForm] = React.useState({
    fullName: "",
    phone: "",
    age: "",
    gender: "male",
    email: "",
    city: "",
    consultationDate: todayIsoDate(),
    doctorId: initialDoctors[0]?.id || "",
    nextFollowupDate: addDaysIsoDate(todayIsoDate(), 7),
    administrativeNotes: "",
    whatsappConsentGranted: true,
  });

  const openAddModal = React.useCallback(() => {
    setFormErrors({});
    setShowOptionalDetails(false);
    setShowAdd(true);
  }, []);

  const clearError = (field: string) => {
    setFormErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  // Open modal when navigated from mobile bottom nav "+" button (`/dashboard/patients?add=1`)
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("add") === "1") {
      openAddModal();
      params.delete("add");
      const nextUrl = params.toString()
        ? `${window.location.pathname}?${params.toString()}`
        : window.location.pathname;
      window.history.replaceState({}, "", nextUrl);
    }

    const handleOpenEvent = () => openAddModal();
    window.addEventListener("nivrog:open-add-patient", handleOpenEvent);
    return () => window.removeEventListener("nivrog:open-add-patient", handleOpenEvent);
  }, [openAddModal]);

  // Skip initial fetch because data was loaded & cached on the server!
  const didMount = React.useRef(false);

  const load = React.useCallback(async (searchQuery?: string, forceRefresh = false) => {
    const query = (searchQuery ?? q).trim();
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (forceRefresh) params.set("refresh", "1");
    const [res, dRes] = await Promise.all([
      fetch(`/api/patients?${params.toString()}`),
      fetch("/api/doctors"),
    ]);
    if (res.ok) {
      const json = await res.json();
      setPatients(json.patients || []);
    }
    if (dRes.ok) {
      const d = await dRes.json();
      setDoctors(d.doctors || []);
      if (!form.doctorId && d.doctors?.[0]) {
        setForm((prev) => ({ ...prev, doctorId: d.doctors[0].id }));
      }
    }
  }, [q, form.doctorId]);

  React.useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      return;
    }
    const t = setTimeout(() => {
      load(q);
    }, 200);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const pendingQrPatients = React.useMemo(
    () =>
      patients.filter(
        (p) => p.registered_via === "whatsapp_qr" && p.pending_followups === 0
      ),
    [patients]
  );

  const openQuickFollowup = React.useCallback(
    (patient: CachedPatientRow) => {
      setFuForm({
        doctorId: doctors[0]?.id || initialDoctors[0]?.id || "",
        followupDate: addDaysIsoDate(todayIsoDate(), 7),
        reasonSummary: "",
      });
      setQuickFollowupPatient(patient);
    },
    [doctors, initialDoctors]
  );

  async function handleSaveQuickFollowup(e: React.FormEvent) {
    e.preventDefault();
    if (!quickFollowupPatient) return;
    setSavingFu(true);
    try {
      const res = await fetch("/api/followups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: quickFollowupPatient.id,
          doctorId: fuForm.doctorId,
          followupDate: fuForm.followupDate,
          reasonSummary: fuForm.reasonSummary.trim() || "Follow-up visit",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not schedule follow-up.", "error");
        return;
      }
      showToast(
        `Follow-up scheduled for ${quickFollowupPatient.full_name} & reminder queued.`,
        "success"
      );
      setQuickFollowupPatient(null);
      await load();
    } finally {
      setSavingFu(false);
    }
  }

  async function openDetail(
    id: string,
    options?: { openEdit?: boolean; openFollowup?: boolean }
  ) {
    const res = await fetch(`/api/patients/${id}`);
    const json = (await res.json()) as PatientDetail & { error?: string };
    if (!res.ok) {
      showToast(json.error || "Failed to load patient profile.", "error");
      return;
    }
    setDetail(json);
    setEditForm({
      fullName: json.patient.full_name || "",
      phone: json.patient.phone ? `+${json.patient.phone}` : "",
      age: json.patient.age != null ? String(json.patient.age) : "",
      gender: json.patient.gender || "male",
      city: json.patient.city || "",
      email: json.patient.email || "",
      administrativeNotes: json.clinicPatient.administrative_notes || "",
    });
    setFuForm({
      doctorId: doctors[0]?.id || initialDoctors[0]?.id || "",
      followupDate: addDaysIsoDate(todayIsoDate(), 7),
      reasonSummary: "",
    });
    setEditingDetail(Boolean(options?.openEdit));
    setAddingFollowup(
      Boolean(options?.openFollowup && json.clinicalRecordsVisible)
    );
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!detail) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/patients/${detail.patient.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: editForm.fullName.trim(),
          phone: editForm.phone.trim(),
          age: editForm.age.trim() ? Number(editForm.age) : null,
          gender: editForm.gender || null,
          city: editForm.city.trim() || null,
          email: editForm.email.trim() || "",
          administrativeNotes: editForm.administrativeNotes.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not update patient details.", "error");
        return;
      }
      showToast("Patient details updated.", "success");
      setEditingDetail(false);
      await load();
      await openDetail(detail.patient.id);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleAddFollowupFromDrawer(e: React.FormEvent) {
    e.preventDefault();
    if (!detail) return;
    setSavingFu(true);
    try {
      const res = await fetch("/api/followups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: detail.patient.id,
          doctorId: fuForm.doctorId,
          followupDate: fuForm.followupDate,
          reasonSummary: fuForm.reasonSummary.trim() || "Follow-up visit",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not schedule follow-up.", "error");
        return;
      }
      showToast("Follow-up scheduled & WhatsApp reminder queued.", "success");
      setAddingFollowup(false);
      await load();
      await openDetail(detail.patient.id);
    } finally {
      setSavingFu(false);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const parsed = patientFormSchema.safeParse({
      fullName: form.fullName,
      phone: form.phone,
      consultationDate: form.consultationDate,
      age: form.age,
      email: form.email,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFormErrors(nextErrors);
      if (nextErrors.age || nextErrors.email) {
        setShowOptionalDetails(true);
      }
      return;
    }

    setFormErrors({});
    setSaving(true);
    try {
      const res = await fetch("/api/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          phone: form.phone.trim(),
          age: form.age.trim() ? Number(form.age) : null,
          gender: form.gender || null,
          email: form.email.trim() || "",
          city: form.city.trim() || undefined,
          consultationDate: form.consultationDate || undefined,
          doctorId: form.doctorId || undefined,
          nextFollowupDate: form.nextFollowupDate || "",
          administrativeNotes: form.administrativeNotes.trim() || undefined,
          whatsappConsentGranted: form.whatsappConsentGranted,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not add patient.", "error");
        return;
      }
      if (json.manualOnboardingInstruction) {
        setManualNotice(json.manualOnboardingInstruction);
        showToast("Patient registered. Manual WhatsApp onboarding required.", "info");
      } else {
        setManualNotice(null);
        showToast(
          "Patient registered, follow-up scheduled & WhatsApp welcome message triggered.",
          "success"
        );
      }
      setShowAdd(false);
      setShowOptionalDetails(false);
      setForm({
        fullName: "",
        phone: "",
        age: "",
        gender: "male",
        email: "",
        city: "",
        consultationDate: todayIsoDate(),
        doctorId: doctors[0]?.id || "",
        nextFollowupDate: addDaysIsoDate(todayIsoDate(), 7),
        administrativeNotes: "",
        whatsappConsentGranted: true,
      });
      load();
    } finally {
      setSaving(false);
    }
  }

  async function updateConsent(patientId: string, nextStatus: "granted" | "withdrawn") {
    const res = await fetch(`/api/patients/${patientId}/consent`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channel: "whatsapp", status: nextStatus, source: "clinic_desk" }),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || "Could not update consent.", "error");
      return;
    }
    showToast(
      nextStatus === "withdrawn"
        ? "WhatsApp consent withdrawn. Automated reminders will be skipped."
        : "WhatsApp consent granted.",
      "success"
    );
    load();
    openDetail(patientId);
  }

  async function sendWhatsAppConsentPrompt() {
    if (!detail) return;
    setSendingWaPrompt(true);
    try {
      const clinicName = detail.clinic?.name || "our clinic";
      const clinicCity = detail.clinic?.city || "your city";
      const res = await fetch("/api/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: detail.patient.id,
          messageType: "template",
          templateName: "clinic_association_confirm",
          templateParams: [clinicName, clinicCity],
          body: `Please confirm connecting your WhatsApp number with ${clinicName}, ${clinicCity} for appointment and follow-up updates.`,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not send WhatsApp prompt.", "error");
        return;
      }
      showToast("WhatsApp confirmation prompt sent to patient.", "success");
    } finally {
      setSendingWaPrompt(false);
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await load(q, true);
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Patients
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Manage patients and records.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={refreshing}
            onClick={handleRefresh}
            aria-label="Refresh patient list"
            title="Refresh"
            className="h-9 w-9 shrink-0 rounded-full p-0 sm:h-10 sm:w-10"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          </Button>
          <Button
            size="sm"
            onClick={openAddModal}
            className="shrink-0 whitespace-nowrap sm:h-10 sm:px-4"
          >
            <Plus className="h-4 w-4" />
            <span className="sm:hidden">Add</span>
            <span className="hidden sm:inline">Add Patient</span>
          </Button>
        </div>
      </div>

      {manualNotice && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <p>
            <strong>Manual Onboarding Instruction:</strong> {manualNotice}
          </p>
          <button
            type="button"
            onClick={() => setManualNotice(null)}
            className="text-amber-800 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {pendingQrPatients.length > 0 && (
        <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-xs text-sky-950">
          <p className="font-semibold text-sky-900">
            New WhatsApp QR{" "}
            {pendingQrPatients.length === 1 ? "patient" : "patients"} waiting for
            follow-up date
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {pendingQrPatients.slice(0, 5).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => openQuickFollowup(p)}
                className="inline-flex items-center gap-1.5 rounded-full border border-sky-300 bg-white px-3 py-1 text-xs font-medium text-sky-900 shadow-sm transition hover:bg-sky-100"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-sky-600" />
                <span>{p.full_name}</span>
                <span className="text-sky-600">· Set follow-up</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Register Patient Popup Modal (does not close on accidental outside click) */}
      {showAdd && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="register-patient-title"
        >
          <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <h2
                  id="register-patient-title"
                  className="text-base font-bold text-slate-900 sm:text-lg"
                >
                  Register Patient
                </h2>
                <p className="text-xs text-slate-500">
                  Add a new patient and schedule follow-up.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                aria-label="Close register patient modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              noValidate
              onSubmit={handleAdd}
              className="flex flex-1 flex-col overflow-y-auto"
            >
              <div className="space-y-4 p-5">
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Label htmlFor="pt-full-name">
                      Full Name
                      <Req />
                    </Label>
                    <Input
                      id="pt-full-name"
                      placeholder="e.g. Rahul Sharma"
                      className={formErrors.fullName ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20" : ""}
                      value={form.fullName}
                      onChange={(e) => {
                        setForm({ ...form, fullName: e.target.value });
                        clearError("fullName");
                      }}
                    />
                    <FieldError message={formErrors.fullName} />
                  </div>

                  <div className="sm:col-span-2">
                    <Label htmlFor="pt-phone">
                      Phone / WhatsApp
                      <Req />
                    </Label>
                    <Input
                      id="pt-phone"
                      type="tel"
                      placeholder="+9198XXXXXXXX"
                      className={formErrors.phone ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20" : ""}
                      value={form.phone}
                      onChange={(e) => {
                        setForm({ ...form, phone: e.target.value });
                        clearError("phone");
                      }}
                    />
                    <FieldError message={formErrors.phone} />
                  </div>

                  <div>
                    <Label htmlFor="pt-consult-date">
                      Date of Consultation
                      <Req />
                    </Label>
                    <Input
                      id="pt-consult-date"
                      type="date"
                      className={formErrors.consultationDate ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20" : ""}
                      value={form.consultationDate}
                      onChange={(e) => {
                        setForm({ ...form, consultationDate: e.target.value });
                        clearError("consultationDate");
                      }}
                    />
                    <FieldError message={formErrors.consultationDate} />
                  </div>

                  <div>
                    <Label htmlFor="pt-followup-date">Next Follow-up Date</Label>
                    <Input
                      id="pt-followup-date"
                      type="date"
                      value={form.nextFollowupDate}
                      onChange={(e) =>
                        setForm({ ...form, nextFollowupDate: e.target.value })
                      }
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <Label htmlFor="pt-doctor">
                      Doctor
                      {doctors.length > 0 && <Req />}
                    </Label>
                    <Select
                      id="pt-doctor"
                      value={form.doctorId}
                      onChange={(e) =>
                        setForm({ ...form, doctorId: e.target.value })
                      }
                    >
                      {doctors.length === 0 && (
                        <option value="">No doctor assigned</option>
                      )}
                      {doctors.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.full_name}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                {/* Collapsible Optional Details (initially closed) */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/60">
                  <button
                    type="button"
                    onClick={() => setShowOptionalDetails((prev) => !prev)}
                    className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition hover:bg-slate-100/70"
                    aria-expanded={showOptionalDetails}
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-800">
                        Optional Details
                      </p>
                      {/* <p className="text-xs text-slate-500">
                        Age, gender, city, email, notes
                      </p> */}
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${showOptionalDetails ? "rotate-180" : ""
                        }`}
                    />
                  </button>

                  {showOptionalDetails && (
                    <div className="grid gap-3 border-t border-slate-200 bg-white p-3.5 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="pt-age">Age</Label>
                        <Input
                          id="pt-age"
                          type="number"
                          min={0}
                          max={130}
                          placeholder="e.g. 34"
                          className={formErrors.age ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20" : ""}
                          value={form.age}
                          onChange={(e) => {
                            setForm({ ...form, age: e.target.value });
                            clearError("age");
                          }}
                        />
                        <FieldError message={formErrors.age} />
                      </div>
                      <div>
                        <Label htmlFor="pt-gender">Gender</Label>
                        <Select
                          id="pt-gender"
                          value={form.gender}
                          onChange={(e) =>
                            setForm({ ...form, gender: e.target.value })
                          }
                        >
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                          <option value="other">Other</option>
                          <option value="prefer_not_to_say">Prefer not to say</option>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="pt-city">City</Label>
                        <Input
                          id="pt-city"
                          placeholder="e.g. Kanpur"
                          value={form.city}
                          onChange={(e) =>
                            setForm({ ...form, city: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <Label htmlFor="pt-email">Email</Label>
                        <Input
                          id="pt-email"
                          type="email"
                          placeholder="patient@example.com"
                          className={formErrors.email ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20" : ""}
                          value={form.email}
                          onChange={(e) => {
                            setForm({ ...form, email: e.target.value });
                            clearError("email");
                          }}
                        />
                        <FieldError message={formErrors.email} />
                      </div>
                      <div className="sm:col-span-2">
                        <Label htmlFor="pt-notes">
                          Administrative Notes (no sensitive diagnosis)
                        </Label>
                        <Textarea
                          id="pt-notes"
                          rows={2}
                          placeholder="Optional desk note..."
                          value={form.administrativeNotes}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              administrativeNotes: e.target.value,
                            })
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Consent checkbox cleanly positioned above the submit buttons */}
                <label className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-700">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    checked={form.whatsappConsentGranted}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        whatsappConsentGranted: e.target.checked,
                      })
                    }
                  />
                  <span>
                    Patient granted consent for WhatsApp
                  </span>
                </label>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50/60 px-5 py-3.5 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAdd(false)}
                  disabled={saving}
                  className="w-full sm:w-auto"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={saving}
                  className="w-full sm:w-auto"
                >
                  {saving ? "Saving..." : "Save Patient"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
        <Input
          placeholder="Search name, phone, Health ID, or code..."
          className="pl-9"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      {patients.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">
          No patients found yet.
        </p>
      ) : (
        <>
          {/* Mobile flat list (no outer card/background to save horizontal space) */}
          <div className="divide-y divide-slate-200 border-y border-slate-200 md:hidden">
            {patients.map((p) => (
              <div
                key={p.id}
                onClick={() => openDetail(p.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openDetail(p.id);
                  }
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-2 py-3 text-left transition active:bg-slate-100"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="truncate text-sm font-semibold text-slate-900">
                      {p.full_name}
                    </span>
                    <span className="shrink-0 font-mono text-xs text-slate-500">
                      {p.clinic_patient_code}
                    </span>
                    <ConsentMark status={p.whatsapp_consent} />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                    <span>+{p.phone}</span>
                    <span>·</span>
                    <span className="capitalize">
                      {p.registered_via.replace("_", " ")}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openQuickFollowup(p);
                    }}
                    aria-label={`Schedule follow-up for ${p.full_name}`}
                    title="Schedule follow-up"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-200/70 hover:text-blue-600"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openDetail(p.id);
                    }}
                    aria-label={`Open ${p.full_name}`}
                    className="inline-flex h-8 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-900"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop flat table (no outer card/background) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">Patient ID</th>
                  <th className="px-3 py-2.5">Full Name</th>
                  <th className="px-3 py-2.5">Phone</th>
                  <th className="px-3 py-2.5">Registered Via</th>
                  <th className="px-3 py-2.5">WA Consent</th>
                  <th className="py-2.5 pl-3 text-right">
                    <span className="sr-only">Open</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {patients.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => openDetail(p.id)}
                    className="cursor-pointer transition hover:bg-slate-100/70"
                  >
                    <td className="py-3 pr-4 font-mono text-xs text-slate-600">
                      <div>{p.clinic_patient_code}</div>
                      {p.health_id && (
                        <div className="text-xs text-sky-700">{p.health_id}</div>
                      )}
                    </td>
                    <td className="px-3 py-3 font-medium text-slate-900">
                      {p.full_name}
                    </td>
                    <td className="px-3 py-3 text-slate-600">+{p.phone}</td>
                    <td className="px-3 py-3 text-xs capitalize text-slate-600">
                      {p.registered_via.replace("_", " ")}
                    </td>
                    <td className="px-3 py-3">
                      <ConsentMark status={p.whatsapp_consent} />
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openQuickFollowup(p);
                          }}
                          aria-label={`Schedule follow-up for ${p.full_name}`}
                          title="Schedule follow-up"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-200/70 hover:text-blue-600"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openDetail(p.id);
                          }}
                          aria-label={`Open ${p.full_name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900"
                        >
                          <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Quick Schedule Follow-up Popup Modal (opens from row Pencil icon) */}
      {quickFollowupPatient && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-followup-title"
        >
          <div className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div className="min-w-0">
                <h2
                  id="quick-followup-title"
                  className="text-base font-bold text-slate-900 sm:text-lg"
                >
                  Schedule Follow-up
                </h2>
                <p className="truncate text-xs text-slate-500">
                  {quickFollowupPatient.full_name} ·{" "}
                  {quickFollowupPatient.clinic_patient_code} · +
                  {quickFollowupPatient.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuickFollowupPatient(null)}
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                aria-label="Close schedule follow-up modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveQuickFollowup}
              className="flex flex-1 flex-col overflow-y-auto"
            >
              <div className="space-y-3.5 p-5">
                <div>
                  <Label htmlFor="qf-doctor">
                    Doctor
                    <Req />
                  </Label>
                  <Select
                    id="qf-doctor"
                    required
                    value={fuForm.doctorId}
                    onChange={(e) =>
                      setFuForm({ ...fuForm, doctorId: e.target.value })
                    }
                  >
                    {doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.full_name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="qf-date">
                    Follow-up Date
                    <Req />
                  </Label>
                  <Input
                    id="qf-date"
                    type="date"
                    required
                    value={fuForm.followupDate}
                    onChange={(e) =>
                      setFuForm({ ...fuForm, followupDate: e.target.value })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="qf-summary">
                    Summary
                    <Req />
                  </Label>
                  <Input
                    id="qf-summary"
                    required
                    placeholder="e.g. 7-day routine review"
                    value={fuForm.reasonSummary}
                    onChange={(e) =>
                      setFuForm({ ...fuForm, reasonSummary: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50/60 px-5 py-3.5 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setQuickFollowupPatient(null)}
                  disabled={savingFu}
                  className="w-full sm:w-auto"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={savingFu}
                  className="w-full sm:w-auto"
                >
                  {savingFu ? "Scheduling..." : "Save Follow-up"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detail && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-6 py-4">
              <div className="min-w-0">
                <h2 className="truncate text-lg font-bold text-slate-900">
                  {detail.patient.full_name}
                </h2>
                <p className="text-xs text-slate-500">
                  {detail.clinicPatient.clinic_patient_code}
                  {detail.patient.health_id ? ` · ${detail.patient.health_id}` : ""} · +{detail.patient.phone}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditingDetail((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                  aria-label="Edit patient details"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  onClick={() => {
                    setDetail(null);
                    setEditingDetail(false);
                    setAddingFollowup(false);
                  }}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                  aria-label="Close patient details"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6 text-sm">
              {editingDetail && (
                <form
                  onSubmit={handleSaveEdit}
                  className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/40 p-4"
                >
                  <p className="text-xs font-semibold uppercase tracking-wider text-blue-900">
                    Edit Patient Details
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <Label htmlFor="ed-name">
                        Full Name
                        <Req />
                      </Label>
                      <Input
                        id="ed-name"
                        required
                        value={editForm.fullName}
                        onChange={(e) =>
                          setEditForm({ ...editForm, fullName: e.target.value })
                        }
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Label htmlFor="ed-phone">
                        Phone / WhatsApp
                        <Req />
                      </Label>
                      <Input
                        id="ed-phone"
                        required
                        value={editForm.phone}
                        onChange={(e) =>
                          setEditForm({ ...editForm, phone: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <Label htmlFor="ed-age">Age</Label>
                      <Input
                        id="ed-age"
                        type="number"
                        min={0}
                        max={130}
                        value={editForm.age}
                        onChange={(e) =>
                          setEditForm({ ...editForm, age: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <Label htmlFor="ed-gender">Gender</Label>
                      <Select
                        id="ed-gender"
                        value={editForm.gender}
                        onChange={(e) =>
                          setEditForm({ ...editForm, gender: e.target.value })
                        }
                      >
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="other">Other</option>
                        <option value="prefer_not_to_say">Prefer not to say</option>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="ed-city">City</Label>
                      <Input
                        id="ed-city"
                        value={editForm.city}
                        onChange={(e) =>
                          setEditForm({ ...editForm, city: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <Label htmlFor="ed-email">Email</Label>
                      <Input
                        id="ed-email"
                        type="email"
                        value={editForm.email}
                        onChange={(e) =>
                          setEditForm({ ...editForm, email: e.target.value })
                        }
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Label htmlFor="ed-notes">Administrative Notes</Label>
                      <Textarea
                        id="ed-notes"
                        rows={2}
                        value={editForm.administrativeNotes}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            administrativeNotes: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingDetail(false)}
                      disabled={savingEdit}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" disabled={savingEdit}>
                      {savingEdit ? "Saving..." : "Save Changes"}
                    </Button>
                  </div>
                </form>
              )}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  WhatsApp Consent Control
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium capitalize">
                    Status:{" "}
                    {detail.consents.find((c) => c.channel === "whatsapp")?.status || "pending"}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={sendingWaPrompt}
                      onClick={sendWhatsAppConsentPrompt}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      {sendingWaPrompt ? "Sending..." : "Send WA Prompt"}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => updateConsent(detail.patient.id, "granted")}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Grant
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => updateConsent(detail.patient.id, "withdrawn")}
                    >
                      <ShieldOff className="h-3.5 w-3.5" />
                      Withdraw
                    </Button>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Appointment History
                </h3>
                <ul className="mt-2 space-y-2">
                  {detail.appointments.map((a) => (
                    <li key={a.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                      <span className="font-semibold">{formatDate(a.appointment_date)}</span> at {a.start_time} — {a.doctor_name} ({a.status})
                    </li>
                  ))}
                  {detail.appointments.length === 0 && (
                    <p className="text-xs text-slate-500">No appointments logged.</p>
                  )}
                </ul>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Follow-up History
                  </h3>
                  {detail.clinicalRecordsVisible && (
                    <Button
                      type="button"
                      size="sm"
                      variant={addingFollowup ? "outline" : "default"}
                      onClick={() => setAddingFollowup((v) => !v)}
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      {addingFollowup ? "Close" : "Set Follow-up"}
                    </Button>
                  )}
                </div>

                {addingFollowup && detail.clinicalRecordsVisible && (
                  <form
                    onSubmit={handleAddFollowupFromDrawer}
                    className="mt-3 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4"
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="dr-fu-doctor">
                          Doctor
                          <Req />
                        </Label>
                        <Select
                          id="dr-fu-doctor"
                          required
                          value={fuForm.doctorId}
                          onChange={(e) =>
                            setFuForm({ ...fuForm, doctorId: e.target.value })
                          }
                        >
                          {doctors.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.full_name}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="dr-fu-date">
                          Follow-up Date
                          <Req />
                        </Label>
                        <Input
                          id="dr-fu-date"
                          type="date"
                          required
                          value={fuForm.followupDate}
                          onChange={(e) =>
                            setFuForm({ ...fuForm, followupDate: e.target.value })
                          }
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <Label htmlFor="dr-fu-summary">
                          Summary
                          <Req />
                        </Label>
                        <Input
                          id="dr-fu-summary"
                          required
                          placeholder="e.g. 7-day routine review"
                          value={fuForm.reasonSummary}
                          onChange={(e) =>
                            setFuForm({ ...fuForm, reasonSummary: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setAddingFollowup(false)}
                        disabled={savingFu}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        size="sm"
                        variant="secondary"
                        disabled={savingFu}
                      >
                        {savingFu ? "Scheduling..." : "Save Follow-up"}
                      </Button>
                    </div>
                  </form>
                )}

                {!detail.clinicalRecordsVisible && (
                  <p className="mt-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
                    Sensitive clinical notes are hidden for Receptionist accounts.
                  </p>
                )}
                <ul className="mt-2 space-y-2">
                  {detail.followups.map((f) => (
                    <li key={f.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                      <p className="font-semibold">
                        {formatDate(f.followup_date)} — {f.reason_summary}
                      </p>
                      <p className="text-slate-500">{f.doctor_name} · {f.status}</p>
                      {detail.clinicalRecordsVisible && f.clinical_note && (
                        <p className="mt-1 rounded bg-sky-50 p-2 text-sky-900">
                          Clinical note: {f.clinical_note}
                        </p>
                      )}
                    </li>
                  ))}
                  {detail.followups.length === 0 && (
                    <p className="text-xs text-slate-500">No follow-ups scheduled yet.</p>
                  )}
                </ul>
              </div>
            </div>

            {detail.clinicalRecordsVisible && (
              <div className="border-t border-slate-200 p-4">
                <a href={`/api/patients/${detail.patient.id}/export`}>
                  <Button variant="outline" className="w-full">
                    <Download className="h-4 w-4" />
                    Export Authorised Patient Record (JSON)
                  </Button>
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
