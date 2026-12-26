"use client";

import * as React from "react";
import { ChevronDown, Plus, RefreshCw, ShieldAlert, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import type {
  CachedDoctorOption,
  CachedFollowupRow,
  CachedPatientRow,
} from "@/lib/cache/server-loaders";
import { FOLLOWUP_STATUS_META, type FollowupStatus } from "@/lib/constants";
import { addDaysIsoDate, formatDate, todayIsoDate } from "@/lib/utils";

const PAGE_SIZE = 20;

function Req() {
  return <span className="ml-0.5 text-rose-500">*</span>;
}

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
  >("due_today");
  const [visibleCount, setVisibleCount] = React.useState(PAGE_SIZE);
  const [clinicalVisible, setClinicalVisible] = React.useState(initialClinicalVisible);
  const [patients, setPatients] = React.useState<Array<{ id: string; full_name: string }>>(initialPatients);
  const [doctors, setDoctors] = React.useState<Array<{ id: string; full_name: string }>>(initialDoctors);
  const [showAdd, setShowAdd] = React.useState(false);
  const [showOptional, setShowOptional] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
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

  const filteredFollowups = React.useMemo(() => {
    const today = todayIsoDate();
    return followups.filter((f) => {
      if (tabFilter === "due_today") {
        return f.followup_date === today && !["completed", "cancelled"].includes(f.status);
      }
      if (tabFilter === "upcoming") {
        return f.followup_date > today && !["completed", "cancelled"].includes(f.status);
      }
      if (tabFilter === "overdue") {
        return (
          f.status === "overdue" ||
          (f.followup_date < today && !["completed", "cancelled"].includes(f.status))
        );
      }
      if (tabFilter === "completed") return f.status === "completed";
      if (tabFilter === "cancelled") return f.status === "cancelled";
      return true;
    });
  }, [followups, tabFilter]);

  const visibleFollowups = React.useMemo(
    () => filteredFollowups.slice(0, visibleCount),
    [filteredFollowups, visibleCount]
  );
  const hasMore = filteredFollowups.length > visibleCount;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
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
      setShowOptional(false);
      setForm({ ...form, reasonSummary: "", clinicalNote: "" });
      load();
    } finally {
      setSaving(false);
    }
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
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Follow-ups
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Manage scheduled patient follow-ups.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {clinicalVisible && (
            <Button
              size="sm"
              onClick={() => {
                setShowOptional(false);
                setShowAdd(true);
              }}
              className="whitespace-nowrap sm:h-10 sm:px-4"
            >
              <Plus className="h-4 w-4" />
              <span className="sm:hidden">Add</span>
              <span className="hidden sm:inline">Add Follow-up</span>
            </Button>
          )}
        </div>
      </div>

      {/* Filter dropdown + Remind button in one clean row */}
      <div className="flex items-center justify-between gap-2.5">
        <Select
          value={tabFilter}
          onChange={(e) => {
            setTabFilter(
              e.target.value as
                | "all"
                | "upcoming"
                | "due_today"
                | "overdue"
                | "completed"
                | "cancelled"
            );
            setVisibleCount(PAGE_SIZE);
          }}
          aria-label="Filter follow-ups"
          className="h-9 max-w-[200px] sm:max-w-[220px]"
        >
          <option value="all">All</option>
          <option value="due_today">Due Today</option>
          <option value="upcoming">Upcoming</option>
          <option value="overdue">Overdue</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </Select>

        <Button
          variant="secondary"
          size="sm"
          disabled={processing}
          onClick={runReminders}
          className="shrink-0 whitespace-nowrap"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${processing ? "animate-spin" : ""}`} />
          {processing ? "Sending..." : "Remind"}
        </Button>
      </div>

      {!clinicalVisible && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
          Receptionist view: Only administrative scheduling fields are visible. Clinical notes require Doctor or Clinic Owner access.
        </div>
      )}

      {/* Add Follow-up Popup Modal (does not close on accidental outside click) */}
      {showAdd && clinicalVisible && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-followup-title"
        >
          <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <h2
                  id="add-followup-title"
                  className="text-base font-bold text-slate-900 sm:text-lg"
                >
                  Schedule Follow-up
                </h2>
                <p className="text-xs text-slate-500">
                  Set a follow-up date and automated reminder.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                aria-label="Close schedule follow-up modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleCreate}
              className="flex flex-1 flex-col overflow-y-auto"
            >
              <div className="space-y-4 p-5">
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="fu-patient">
                      Patient
                      <Req />
                    </Label>
                    <Select
                      id="fu-patient"
                      required
                      value={form.patientId}
                      onChange={(e) => setForm({ ...form, patientId: e.target.value })}
                    >
                      {patients.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="fu-doctor">
                      Doctor
                      <Req />
                    </Label>
                    <Select
                      id="fu-doctor"
                      required
                      value={form.doctorId}
                      onChange={(e) => setForm({ ...form, doctorId: e.target.value })}
                    >
                      {doctors.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.full_name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="fu-date">
                      Follow-up Date
                      <Req />
                    </Label>
                    <Input
                      id="fu-date"
                      type="date"
                      required
                      value={form.followupDate}
                      onChange={(e) => setForm({ ...form, followupDate: e.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="fu-summary">
                      Summary
                      <Req />
                    </Label>
                    <Input
                      id="fu-summary"
                      required
                      placeholder="e.g. 7-day routine review"
                      value={form.reasonSummary}
                      onChange={(e) => setForm({ ...form, reasonSummary: e.target.value })}
                    />
                  </div>
                </div>

                {/* Collapsible Optional Details (initially closed) */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/60">
                  <button
                    type="button"
                    onClick={() => setShowOptional((prev) => !prev)}
                    className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition hover:bg-slate-100/70"
                    aria-expanded={showOptional}
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-800">
                        Optional Details
                      </p>
                      <p className="text-xs text-slate-500">
                        Restricted clinical note
                      </p>
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                        showOptional ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {showOptional && (
                    <div className="border-t border-slate-200 bg-white p-3.5">
                      <Label htmlFor="fu-clinical">
                        Clinical Note (private, never sent on WhatsApp)
                      </Label>
                      <Textarea
                        id="fu-clinical"
                        rows={2}
                        placeholder="Optional private note..."
                        value={form.clinicalNote}
                        onChange={(e) => setForm({ ...form, clinicalNote: e.target.value })}
                      />
                    </div>
                  )}
                </div>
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
                <Button type="submit" disabled={saving} className="w-full sm:w-auto">
                  {saving ? "Saving..." : "Save Follow-up"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {visibleFollowups.length === 0 ? (
        <p className="border-y border-slate-200 py-10 text-center text-sm text-slate-500">
          No follow-ups found.
        </p>
      ) : (
        <>
          {/* Mobile flat list (no outer card/background to save horizontal space) */}
          <div className="divide-y divide-slate-200 border-y border-slate-200 md:hidden">
            {visibleFollowups.map((f) => (
              <div key={f.id} className="space-y-2 py-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="truncate text-sm font-semibold text-slate-900">
                      {f.patient_name}
                    </span>
                    <Badge className={FOLLOWUP_STATUS_META[f.status].badge}>
                      {FOLLOWUP_STATUS_META[f.status].label}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                    <span className="font-medium text-slate-700">
                      {formatDate(f.followup_date)}
                    </span>
                    <span>·</span>
                    <span>{f.doctor_name}</span>
                    <span>·</span>
                    <span className="capitalize">
                      {f.reminder_status.replace(/_/g, " ")}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800">{f.reason_summary}</p>
                  {clinicalVisible && f.clinical_note && (
                    <p className="rounded-lg bg-sky-50 px-2.5 py-1.5 text-xs text-sky-900">
                      Clinical: {f.clinical_note}
                    </p>
                  )}
                </div>
                <Select
                  className="h-9 w-full text-xs"
                  value={f.status}
                  onChange={(e) => updateStatus(f.id, e.target.value as FollowupStatus)}
                  aria-label={`Change follow-up status for ${f.patient_name}`}
                >
                  <option value="upcoming">Upcoming</option>
                  <option value="reminder_sent">Reminder Sent</option>
                  <option value="patient_responded">Patient Responded</option>
                  <option value="appointment_booked">Appointment Booked</option>
                  <option value="completed">Completed</option>
                  <option value="overdue">Overdue</option>
                  <option value="cancelled">Cancelled</option>
                </Select>
              </div>
            ))}
          </div>

          {/* Desktop flat table (no outer card/background) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="px-3 py-2.5">Patient</th>
                  <th className="px-3 py-2.5">Doctor</th>
                  <th className="px-3 py-2.5">Summary</th>
                  <th className="px-3 py-2.5">Reminder</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="py-2.5 pl-3 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {visibleFollowups.map((f) => (
                  <tr key={f.id} className="transition hover:bg-slate-100/70">
                    <td className="whitespace-nowrap py-3 pr-4 font-medium text-slate-900">
                      {formatDate(f.followup_date)}
                    </td>
                    <td className="px-3 py-3 font-medium text-slate-900">
                      {f.patient_name}
                    </td>
                    <td className="px-3 py-3 text-slate-600">{f.doctor_name}</td>
                    <td className="px-3 py-3">
                      <p className="text-sm text-slate-800">{f.reason_summary}</p>
                      {clinicalVisible && f.clinical_note && (
                        <p className="mt-1 rounded bg-sky-50 px-2 py-1 text-xs text-sky-900">
                          Clinical: {f.clinical_note}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs capitalize text-slate-600">
                      {f.reminder_status.replace(/_/g, " ")}
                    </td>
                    <td className="px-3 py-3">
                      <Badge className={FOLLOWUP_STATUS_META[f.status].badge}>
                        {FOLLOWUP_STATUS_META[f.status].label}
                      </Badge>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <Select
                        className="inline-block h-8 w-40 text-xs"
                        value={f.status}
                        onChange={(e) => updateStatus(f.id, e.target.value as FollowupStatus)}
                        aria-label={`Change follow-up status for ${f.patient_name}`}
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
          {hasMore && (
            <div className="pt-1 text-center">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
              >
                Show more
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
