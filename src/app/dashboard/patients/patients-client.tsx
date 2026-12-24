"use client";

import * as React from "react";
import { Download, Plus, Search, ShieldOff, ShieldCheck, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import type { CachedDoctorOption, CachedPatientRow } from "@/lib/cache/server-loaders";
import { formatDate, todayIsoDate, addDaysIsoDate } from "@/lib/utils";

interface PatientDetail {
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
  const [detail, setDetail] = React.useState<PatientDetail | null>(null);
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

  // Skip initial fetch because data was loaded & cached on the server!
  const didMount = React.useRef(false);

  const load = React.useCallback(async (searchQuery?: string) => {
    const query = (searchQuery ?? q).trim();
    const params = new URLSearchParams();
    if (query) params.set("q", query);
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

  async function openDetail(id: string) {
    const res = await fetch(`/api/patients/${id}`);
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || "Failed to load patient profile.", "error");
      return;
    }
    setDetail(json);
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/patients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: form.fullName,
        phone: form.phone,
        age: form.age ? Number(form.age) : null,
        gender: form.gender || null,
        email: form.email || "",
        city: form.city || undefined,
        consultationDate: form.consultationDate || undefined,
        doctorId: form.doctorId || undefined,
        nextFollowupDate: form.nextFollowupDate || "",
        administrativeNotes: form.administrativeNotes || undefined,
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Patients</h1>
          <p className="text-sm text-slate-500">
            Clinic-isolated patient directory with per-clinic WhatsApp consent tracking.
          </p>
        </div>
        <Button onClick={() => setShowAdd((v) => !v)}>
          <Plus className="h-4 w-4" />
          Add Patient
        </Button>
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

      {showAdd && (
        <Card>
          <CardContent className="p-5">
            <h2 className="mb-4 text-base font-semibold text-slate-900">
              Register New Patient (Data Minimized)
            </h2>
            <form onSubmit={handleAdd} className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label>Full Name *</Label>
                <Input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
              </div>
              <div>
                <Label>Phone / WhatsApp *</Label>
                <Input required placeholder="+9198XXXXXXXX" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div>
                <Label>Age (optional)</Label>
                <Input type="number" min={0} max={130} value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} />
              </div>
              <div>
                <Label>Gender (optional)</Label>
                <Select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                  <option value="prefer_not_to_say">Prefer not to say</option>
                </Select>
              </div>
              <div>
                <Label>City</Label>
                <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </div>
              <div>
                <Label>Email (optional)</Label>
                <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div>
                <Label>Date of Consultation *</Label>
                <Input
                  type="date"
                  required
                  value={form.consultationDate}
                  onChange={(e) => setForm({ ...form, consultationDate: e.target.value })}
                />
              </div>
              <div>
                <Label>Doctor *</Label>
                <Select
                  value={form.doctorId}
                  onChange={(e) => setForm({ ...form, doctorId: e.target.value })}
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>{d.full_name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Next Follow-up Date</Label>
                <Input
                  type="date"
                  value={form.nextFollowupDate}
                  onChange={(e) => setForm({ ...form, nextFollowupDate: e.target.value })}
                />
              </div>
              <div className="sm:col-span-3">
                <Label>Administrative Notes (no sensitive diagnosis)</Label>
                <Textarea rows={2} value={form.administrativeNotes} onChange={(e) => setForm({ ...form, administrativeNotes: e.target.value })} />
              </div>
              <div className="flex items-center justify-between gap-3 sm:col-span-3">
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.whatsappConsentGranted}
                    onChange={(e) => setForm({ ...form, whatsappConsentGranted: e.target.checked })}
                  />
                  Patient granted consent for WhatsApp appointment &amp; follow-up reminders
                </label>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>
                    Cancel
                  </Button>
                  <Button type="submit">Save Patient</Button>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>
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

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Patient ID</th>
                <th className="px-4 py-3">Full Name</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Registered Via</th>
                <th className="px-4 py-3">WA Consent</th>
                <th className="px-4 py-3">Appts / Follow-ups</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {patients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No patients found in this clinic.
                  </td>
                </tr>
              ) : (
                patients.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      <div>{p.clinic_patient_code}</div>
                      {p.health_id && (
                        <div className="text-[10px] text-sky-700">{p.health_id}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{p.full_name}</td>
                    <td className="px-4 py-3 text-slate-600">+{p.phone}</td>
                    <td className="px-4 py-3 text-xs capitalize text-slate-600">
                      {p.registered_via.replace("_", " ")}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        className={
                          p.whatsapp_consent === "granted"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : p.whatsapp_consent === "withdrawn"
                            ? "border-rose-200 bg-rose-50 text-rose-700"
                            : "border-amber-200 bg-amber-50 text-amber-700"
                        }
                      >
                        {p.whatsapp_consent}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {p.appointment_count} appts · {p.pending_followups} pending
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="outline" size="sm" onClick={() => openDetail(p.id)}>
                        View Profile
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {detail && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{detail.patient.full_name}</h2>
                <p className="text-xs text-slate-500">
                  {detail.clinicPatient.clinic_patient_code}
                  {detail.patient.health_id ? ` · ${detail.patient.health_id}` : ""} · +{detail.patient.phone}
                </p>
              </div>
              <button
                onClick={() => setDetail(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close patient details"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6 text-sm">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  WhatsApp Consent Control
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium capitalize">
                    Status:{" "}
                    {detail.consents.find((c) => c.channel === "whatsapp")?.status || "pending"}
                  </span>
                  <div className="flex gap-2">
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
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Follow-up History
                </h3>
                {!detail.clinicalRecordsVisible && (
                  <p className="mt-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-900">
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
