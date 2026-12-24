"use client";

import * as React from "react";
import { Plus, RefreshCw, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import type {
  CachedDoctorOption,
  CachedFollowupRow,
  CachedPatientRow,
} from "@/lib/cache/server-loaders";
import { FOLLOWUP_STATUS_META, type FollowupStatus } from "@/lib/constants";
import { addDaysIsoDate, formatDate, todayIsoDate } from "@/lib/utils";

export function FollowupsClient({
  initialFollowups,
  initialPatients,
  initialDoctors,
  initialClinicalVisible,
}: {
  initialFollowups: CachedFollowupRow[];
  initialPatients: CachedPatientRow[];
  initialDoctors: CachedDoctorOption[];
  initialClinicalVisible: boolean;
}) {
  const { showToast } = useToast();
  const [followups, setFollowups] = React.useState<CachedFollowupRow[]>(initialFollowups);
  const [tabFilter, setTabFilter] = React.useState<
    "all" | "upcoming" | "due_today" | "overdue" | "completed" | "cancelled"
  >("all");
  const [clinicalVisible, setClinicalVisible] = React.useState(initialClinicalVisible);
  const [patients, setPatients] = React.useState<Array<{ id: string; full_name: string }>>(initialPatients);
  const [doctors, setDoctors] = React.useState<Array<{ id: string; full_name: string }>>(initialDoctors);
  const [showAdd, setShowAdd] = React.useState(false);
  const [processing, setProcessing] = React.useState(false);
  const [form, setForm] = React.useState({
    patientId: initialPatients[0]?.id || "",
    doctorId: initialDoctors[0]?.id || "",
    followupDate: addDaysIsoDate(todayIsoDate(), 7),
    reasonSummary: "",
    clinicalNote: "",
  });

  // Zero initial client fetch — data comes straight from cached Server Component!
  const load = React.useCallback(async () => {
    const [fRes, pRes, dRes] = await Promise.all([
      fetch("/api/followups"),
      fetch("/api/patients"),
      fetch("/api/doctors"),
    ]);
    if (fRes.ok) {
      const f = await fRes.json();
      setFollowups(f.followups || []);
      setClinicalVisible(Boolean(f.clinicalNotesVisible));
    }
    if (pRes.ok) {
      const p = await pRes.json();
      setPatients(p.patients || []);
      if (!form.patientId && p.patients?.[0]) {
        setForm((prev) => ({ ...prev, patientId: p.patients[0].id }));
      }
    }
    if (dRes.ok) {
      const d = await dRes.json();
      setDoctors(d.doctors || []);
      if (!form.doctorId && d.doctors?.[0]) {
        setForm((prev) => ({ ...prev, doctorId: d.doctors[0].id }));
      }
    }
  }, [form.patientId, form.doctorId]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/followups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || "Failed to schedule follow-up.", "error");
      return;
    }
    showToast("Follow-up created & reminder scheduled.", "success");
    setShowAdd(false);
    setForm({ ...form, reasonSummary: "", clinicalNote: "" });
    load();
  }

  async function updateStatus(id: string, status: FollowupStatus) {
    const res = await fetch(`/api/followups/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast("Follow-up status updated.", "success");
      load();
    }
  }

  async function runReminders() {
    setProcessing(true);
    try {
      const res = await fetch("/api/followups/process-reminders", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not process reminders.", "error");
        return;
      }
      showToast(
        `Processed ${json.processed} due reminders (${json.sentCount} sent, ${json.skippedNoConsent} skipped for consent withdrawal).`,
        "success"
      );
      load();
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Follow-up Management</h1>
          <p className="text-sm text-slate-500">
            Track post-consultation follow-ups and consent-gated generic WhatsApp reminders.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" disabled={processing} onClick={runReminders}>
            <RefreshCw className={`h-4 w-4 ${processing ? "animate-spin" : ""}`} />
            Process Due Reminders
          </Button>
          {clinicalVisible && (
            <Button onClick={() => setShowAdd((v) => !v)}>
              <Plus className="h-4 w-4" />
              Add Follow-up
            </Button>
          )}
        </div>
      </div>

      {!clinicalVisible && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
          Receptionist view: Only administrative scheduling fields are visible. Sensitive clinical notes and creating doctor follow-ups require Doctor or Clinic Owner access.
        </div>
      )}

      {showAdd && clinicalVisible && (
        <Card>
          <CardContent className="p-5">
            <h2 className="mb-4 text-base font-semibold text-slate-900">
              Schedule Doctor Follow-up
            </h2>
            <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label>Patient *</Label>
                <Select required value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })}>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>{p.full_name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Doctor *</Label>
                <Select required value={form.doctorId} onChange={(e) => setForm({ ...form, doctorId: e.target.value })}>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>{d.full_name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Follow-up Date *</Label>
                <Input type="date" required value={form.followupDate} onChange={(e) => setForm({ ...form, followupDate: e.target.value })} />
              </div>
              <div className="sm:col-span-3">
                <Label>Administrative Summary (safe for reception desk) *</Label>
                <Input required placeholder="e.g. 7-day routine review" value={form.reasonSummary} onChange={(e) => setForm({ ...form, reasonSummary: e.target.value })} />
              </div>
              <div className="sm:col-span-3">
                <Label>Restricted Clinical Note (hidden from receptionists &amp; never sent over WhatsApp)</Label>
                <Textarea rows={2} value={form.clinicalNote} onChange={(e) => setForm({ ...form, clinicalNote: e.target.value })} />
              </div>
              <div className="flex justify-end gap-2 sm:col-span-3">
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
                <Button type="submit">Save &amp; Schedule Reminder</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["all", "All"],
            ["due_today", "Due Today"],
            ["upcoming", "Upcoming"],
            ["overdue", "Overdue"],
            ["completed", "Completed"],
            ["cancelled", "Cancelled"],
          ] as const
        ).map(([id, label]) => (
          <Button
            key={id}
            size="sm"
            variant={tabFilter === id ? "default" : "outline"}
            onClick={() => setTabFilter(id)}
          >
            {label}
          </Button>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Follow-up Date</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Doctor</th>
                <th className="px-4 py-3">Summary</th>
                <th className="px-4 py-3">Reminder</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {followups
                .filter((f) => {
                  const today = todayIsoDate();
                  if (tabFilter === "due_today") {
                    return f.followup_date === today && !["completed", "cancelled"].includes(f.status);
                  }
                  if (tabFilter === "upcoming") {
                    return f.followup_date > today && !["completed", "cancelled"].includes(f.status);
                  }
                  if (tabFilter === "overdue") {
                    return f.status === "overdue" || (f.followup_date < today && !["completed", "cancelled"].includes(f.status));
                  }
                  if (tabFilter === "completed") return f.status === "completed";
                  if (tabFilter === "cancelled") return f.status === "cancelled";
                  return true;
                })
                .map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium">{formatDate(f.followup_date)}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{f.patient_name}</td>
                    <td className="px-4 py-3 text-slate-600">{f.doctor_name}</td>
                    <td className="px-4 py-3">
                      <p className="text-xs text-slate-800">{f.reason_summary}</p>
                      {clinicalVisible && f.clinical_note && (
                        <p className="mt-1 rounded bg-sky-50 px-2 py-1 text-[11px] text-sky-900">
                          Clinical: {f.clinical_note}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs capitalize text-slate-600">
                      {f.reminder_status.replace(/_/g, " ")}
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={FOLLOWUP_STATUS_META[f.status].badge}>
                        {FOLLOWUP_STATUS_META[f.status].label}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Select
                        className="inline-block h-8 w-40 text-xs"
                        value={f.status}
                        onChange={(e) => updateStatus(f.id, e.target.value as FollowupStatus)}
                      >
                        <option value="upcoming">Upcoming</option>
                        <option value="reminder_sent">Reminder Sent</option>
                        <option value="patient_responded">Patient Responded</option>
                        <option value="appointment_booked">Appointment Booked</option>
                        <option value="completed">Completed</option>
                        <option value="overdue">Overdue</option>
                        <option value="cancelled">Cancelled</option>
                      </Select>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
