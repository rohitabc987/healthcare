"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import type {
  CachedAppointmentRow,
  CachedCallbackRow,
  CachedDoctorOption,
  CachedPatientRow,
} from "@/lib/cache/server-loaders";
import {
  APPOINTMENT_STATUS_META,
  PILOT_FEATURES,
  type AppointmentStatus,
} from "@/lib/constants";
import { formatDate, formatTime, todayIsoDate } from "@/lib/utils";

const PAGE_SIZE = 20;

export function AppointmentsClient({
  initialAppointments,
  initialCallbacks,
  initialPatients,
  initialDoctors,
}: {
  initialAppointments: CachedAppointmentRow[];
  initialCallbacks: CachedCallbackRow[];
  initialPatients: CachedPatientRow[];
  initialDoctors: CachedDoctorOption[];
}) {
  const { showToast } = useToast();
  const todayStr = todayIsoDate();
  const sortedInitial = React.useMemo(
    () =>
      [...initialAppointments]
        .filter((a) => a.appointment_date === todayStr)
        .sort((a, b) =>
          `${b.appointment_date} ${b.start_time}`.localeCompare(
            `${a.appointment_date} ${a.start_time}`
          )
        ),
    [initialAppointments, todayStr]
  );
  const [appointments, setAppointments] = React.useState<CachedAppointmentRow[]>(() =>
    sortedInitial.slice(0, PAGE_SIZE)
  );
  const [hasMore, setHasMore] = React.useState(sortedInitial.length > PAGE_SIZE);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [callbacks, setCallbacks] = React.useState<CachedCallbackRow[]>(
    () => initialCallbacks.filter((cb) => cb.status === "pending")
  );
  const [patients, setPatients] = React.useState<Array<{ id: string; full_name: string }>>(initialPatients);
  const [doctors, setDoctors] = React.useState<Array<{ id: string; full_name: string }>>(initialDoctors);
  const [statusFilter, setStatusFilter] = React.useState("");
  const [rangeFilter, setRangeFilter] = React.useState<"all" | "today" | "7d" | "30d">("today");
  const [showNew, setShowNew] = React.useState(false);
  const [form, setForm] = React.useState({
    patientId: initialPatients[0]?.id || "",
    doctorId: initialDoctors[0]?.id || "",
    appointmentDate: todayIsoDate(),
    startTime: "12:00",
    endTime: "12:15",
    appointmentType: "consultation",
    notes: "",
    sendWhatsappConfirmation: true,
  });

  // Skip initial fetch because data was loaded & cached on the server!
  const didMount = React.useRef(false);

  const loadAppointments = React.useCallback(
    async (offset = 0, append = false) => {
      if (append) setLoadingMore(true);
      try {
        const params = new URLSearchParams({
          limit: String(PAGE_SIZE),
          offset: String(offset),
          range: rangeFilter,
        });
        if (statusFilter) params.set("status", statusFilter);
        const aRes = await fetch(`/api/appointments?${params.toString()}`);
        if (aRes.ok) {
          const a = await aRes.json();
          const rows = (a.appointments || []) as CachedAppointmentRow[];
          setAppointments((prev) => {
            if (!append) return rows;
            const seen = new Set(prev.map((r) => r.id));
            return [...prev, ...rows.filter((r) => !seen.has(r.id))];
          });
          setHasMore(Boolean(a.hasMore));
        }
      } finally {
        if (append) setLoadingMore(false);
      }
    },
    [rangeFilter, statusFilter]
  );

  const load = React.useCallback(async () => {
    const [, pRes, dRes, cbRes] = await Promise.all([
      loadAppointments(0, false),
      fetch("/api/patients"),
      fetch("/api/doctors"),
      fetch("/api/callbacks"),
    ]);
    if (cbRes.ok) {
      const cb = await cbRes.json();
      setCallbacks(
        ((cb.callbacks || []) as CachedCallbackRow[]).filter(
          (r) => r.status === "pending"
        )
      );
    }
    if (pRes.ok) {
      const p = await pRes.json();
      setPatients(p.patients || []);
      if (!form.patientId && p.patients?.[0]) {
        setForm((f) => ({ ...f, patientId: p.patients[0].id }));
      }
    }
    if (dRes.ok) {
      const d = await dRes.json();
      setDoctors(d.doctors || []);
      if (!form.doctorId && d.doctors?.[0]) {
        setForm((f) => ({ ...f, doctorId: d.doctors[0].id }));
      }
    }
  }, [loadAppointments, form.patientId, form.doctorId]);

  React.useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      return;
    }
    loadAppointments(0, false);
  }, [statusFilter, rangeFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || "Could not create appointment.", "error");
      return;
    }
    showToast(
      `Appointment booked${json.whatsappStatus === "sent" ? " & WhatsApp confirmation sent" : ""}.`,
      "success"
    );
    setShowNew(false);
    load();
  }

  async function updateStatus(id: string, status: AppointmentStatus) {
    const res = await fetch(`/api/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        notifyWhatsapp: ["confirmed", "cancelled", "rejected"].includes(status),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || "Failed to update appointment.", "error");
      return;
    }
    showToast(`Marked appointment as ${status.replace("_", " ")}.`, "success");
    load();
  }

  async function markContactRequestDone(id: string) {
    const res = await fetch("/api/callbacks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "completed" }),
    });
    if (res.ok) {
      setCallbacks((prev) => prev.filter((r) => r.id !== id));
      showToast("Marked contact request as done.", "success");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-full items-center justify-between gap-3 sm:w-auto">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Appointments
            </h1>
            <p className="text-xs text-slate-500 sm:text-sm">
              Manage scheduled clinic visits.
            </p>
          </div>
          <Button
            size="sm"
            onClick={() => setShowNew((v) => !v)}
            className="shrink-0 whitespace-nowrap sm:hidden"
          >
            <Plus className="h-4 w-4" />
            New
          </Button>
        </div>
        <div className="grid w-full grid-cols-2 items-center gap-2 sm:flex sm:w-auto">
          <Select
            className="h-9 w-full sm:w-36"
            value={rangeFilter}
            onChange={(e) =>
              setRangeFilter(e.target.value as "all" | "today" | "7d" | "30d")
            }
            aria-label="Filter appointments by date"
          >
            <option value="all">All Dates</option>
            <option value="today">Today</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </Select>
          <Select
            className="h-9 w-full sm:w-36"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter appointments by status"
          >
            <option value="">All Statuses</option>
            <option value="requested">Requested</option>
            <option value="confirmed">Confirmed</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="no_show">No-show</option>
          </Select>
          <Button
            onClick={() => setShowNew((v) => !v)}
            className="hidden shrink-0 whitespace-nowrap sm:inline-flex"
          >
            <Plus className="h-4 w-4" />
            New Appointment
          </Button>
        </div>
      </div>

      {showNew && (
        <Card>
          <CardContent className="p-5">
            <h2 className="mb-4 text-base font-semibold text-slate-900">Book Appointment</h2>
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
                <Label>Type</Label>
                <Select value={form.appointmentType} onChange={(e) => setForm({ ...form, appointmentType: e.target.value })}>
                  <option value="consultation">Consultation</option>
                  <option value="follow_up">Follow-up</option>
                  {PILOT_FEATURES.onlineConsultations && (
                    <option value="teleconsult">Teleconsult</option>
                  )}
                  <option value="procedure">Procedure</option>
                </Select>
              </div>
              <div>
                <Label>Date *</Label>
                <Input type="date" required value={form.appointmentDate} onChange={(e) => setForm({ ...form, appointmentDate: e.target.value })} />
              </div>
              <div>
                <Label>Start Time *</Label>
                <Input type="time" required value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
              </div>
              <div>
                <Label>End Time *</Label>
                <Input type="time" required value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
              </div>
              <div className="sm:col-span-3">
                <Label>Notes (administrative)</Label>
                <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional desk note" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-3">
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.sendWhatsappConfirmation}
                    onChange={(e) => setForm({ ...form, sendWhatsappConfirmation: e.target.checked })}
                  />
                  Send WhatsApp appointment confirmation template
                </label>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setShowNew(false)}>
                    Cancel
                  </Button>
                  <Button type="submit">Confirm Booking</Button>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {appointments.length === 0 ? (
        <p className="border-y border-slate-200 py-10 text-center text-sm text-slate-500">
          No appointments found.
        </p>
      ) : (
        <>
          {/* Mobile flat list (no outer card/background to save horizontal space) */}
          <div className="divide-y divide-slate-200 border-y border-slate-200 md:hidden">
            {appointments.map((a) => (
              <div key={a.id} className="space-y-2 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="truncate text-sm font-semibold text-slate-900">
                        {a.patient_name}
                      </span>
                      <Badge className={APPOINTMENT_STATUS_META[a.status].badge}>
                        {APPOINTMENT_STATUS_META[a.status].label}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-600">
                      <span className="font-medium text-slate-800">
                        {formatDate(a.appointment_date)}
                      </span>{" "}
                      · {formatTime(a.start_time)} – {formatTime(a.end_time)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {a.doctor_name} ·{" "}
                      <span className="capitalize">
                        {(a.consultation_mode || a.appointment_type).replace(/_/g, " ")}
                      </span>
                    </p>
                    {a.reason && (
                      <p className="text-xs text-slate-500">{a.reason}</p>
                    )}
                  </div>
                </div>
                <Select
                  className="h-8 w-full text-xs"
                  value={a.status}
                  onChange={(e) => updateStatus(a.id, e.target.value as AppointmentStatus)}
                  aria-label={`Change status for ${a.patient_name}`}
                >
                  <option value="requested">Pending / Requested</option>
                  <option value="confirmed">Confirm</option>
                  <option value="rejected">Reject</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="no_show">No-show</option>
                </Select>
              </div>
            ))}
          </div>

          {/* Desktop flat table (no outer card/background) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">Date &amp; Time</th>
                  <th className="px-3 py-2.5">Patient</th>
                  <th className="px-3 py-2.5">Doctor</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="py-2.5 pl-3 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {appointments.map((a) => (
                  <tr key={a.id} className="transition hover:bg-slate-100/70">
                    <td className="py-3 pr-4">
                      <p className="font-medium text-slate-900">{formatDate(a.appointment_date)}</p>
                      <p className="text-xs text-slate-500">
                        {formatTime(a.start_time)} – {formatTime(a.end_time)}
                      </p>
                    </td>
                    <td className="px-3 py-3 font-medium text-slate-900">{a.patient_name}</td>
                    <td className="px-3 py-3 text-slate-600">{a.doctor_name}</td>
                    <td className="px-3 py-3 text-xs text-slate-600">
                      <p className="font-medium capitalize text-slate-800">
                        {(a.consultation_mode || a.appointment_type).replace(/_/g, " ")}
                      </p>
                      {a.reason && <p className="text-xs text-slate-500">{a.reason}</p>}
                    </td>
                    <td className="px-3 py-3">
                      <Badge className={APPOINTMENT_STATUS_META[a.status].badge}>
                        {APPOINTMENT_STATUS_META[a.status].label}
                      </Badge>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <Select
                        className="inline-block h-8 w-36 text-xs"
                        value={a.status}
                        onChange={(e) => updateStatus(a.id, e.target.value as AppointmentStatus)}
                        aria-label={`Change status for ${a.patient_name}`}
                      >
                        <option value="requested">Pending / Requested</option>
                        <option value="confirmed">Confirm</option>
                        <option value="rejected">Reject</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                        <option value="no_show">No-show</option>
                      </Select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {hasMore && (
        <div className="pt-1 text-center">
          <Button
            size="sm"
            variant="outline"
            disabled={loadingMore}
            onClick={() => loadAppointments(appointments.length, true)}
          >
            {loadingMore ? "Loading..." : "Show more"}
          </Button>
        </div>
      )}

      {/* Shown ONLY when patients have tapped Contact Clinic on WhatsApp */}
      {callbacks.length > 0 && (
        <section className="space-y-2.5 pt-2">
          <div className="space-y-0.5">
            <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
              Contact Clinic Requests
            </h2>
            <p className="text-xs text-slate-500">
              Patients waiting for a callback from the clinic desk.
            </p>
          </div>
          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {callbacks.map((cb) => (
              <div
                key={cb.id}
                className="flex items-center justify-between gap-3 py-3 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-sm font-semibold text-slate-900">
                      {cb.patient_name}
                    </span>
                    <span className="font-mono text-xs text-slate-500">
                      +{cb.patient_phone}
                    </span>
                  </div>
                  <p className="text-slate-600">{cb.preferred_time}</p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => markContactRequestDone(cb.id)}
                  className="shrink-0"
                >
                  Done
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
