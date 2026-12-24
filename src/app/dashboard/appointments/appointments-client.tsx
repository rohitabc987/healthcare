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
  const [appointments, setAppointments] = React.useState<CachedAppointmentRow[]>(initialAppointments);
  const [callbacks, setCallbacks] = React.useState<CachedCallbackRow[]>(initialCallbacks);
  const [patients, setPatients] = React.useState<Array<{ id: string; full_name: string }>>(initialPatients);
  const [doctors, setDoctors] = React.useState<Array<{ id: string; full_name: string }>>(initialDoctors);
  const [statusFilter, setStatusFilter] = React.useState("");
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

  const load = React.useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    const [aRes, pRes, dRes, cbRes] = await Promise.all([
      fetch(`/api/appointments?${params.toString()}`),
      fetch("/api/patients"),
      fetch("/api/doctors"),
      fetch("/api/callbacks"),
    ]);
    if (aRes.ok) {
      const a = await aRes.json();
      setAppointments(a.appointments || []);
    }
    if (cbRes.ok) {
      const cb = await cbRes.json();
      setCallbacks(cb.callbacks || []);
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
  }, [statusFilter, form.patientId, form.doctorId]);

  React.useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      return;
    }
    load();
  }, [statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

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

  async function updateCallback(id: string, status: "completed" | "cancelled") {
    const res = await fetch("/api/callbacks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      showToast(`Callback marked ${status}.`, "success");
      load();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Appointments</h1>
          <p className="text-sm text-slate-500">
            Doctor-wise scheduling with automatic overlap prevention and WhatsApp confirmations.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select
            className="h-9 w-40"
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
          <Button onClick={() => setShowNew((v) => !v)}>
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

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Doctor</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {appointments.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{formatDate(a.appointment_date)}</p>
                    <p className="text-xs text-slate-500">
                      {formatTime(a.start_time)} – {formatTime(a.end_time)}
                    </p>
                  </td>
                  <td className="px-4 py-3 font-medium">{a.patient_name}</td>
                  <td className="px-4 py-3 text-slate-600">{a.doctor_name}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <p className="font-medium capitalize text-slate-800">
                      {(a.consultation_mode || a.appointment_type).replace(/_/g, " ")}
                    </p>
                    {a.reason && <p className="text-[11px] text-slate-500">{a.reason}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <Badge className={APPOINTMENT_STATUS_META[a.status].badge}>
                      {APPOINTMENT_STATUS_META[a.status].label}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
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
      </Card>

      <Card>
        <CardContent className="p-5">
          <h2 className="text-base font-bold text-slate-900">
            Doctor Callback Requests (WhatsApp)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Patients requesting a call back from the clinic team.
          </p>
          {callbacks.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">No callback requests yet.</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {callbacks.map((cb) => (
                <div
                  key={cb.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {cb.patient_name}{" "}
                      <span className="font-mono font-normal text-slate-500">
                        +{cb.patient_phone}
                      </span>
                    </p>
                    <p className="text-slate-600">Preferred time: {cb.preferred_time}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      className={
                        cb.status === "completed"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : cb.status === "cancelled"
                          ? "border-slate-200 bg-slate-100 text-slate-600"
                          : "border-amber-200 bg-amber-50 text-amber-800"
                      }
                    >
                      {cb.status}
                    </Badge>
                    {cb.status === "pending" && (
                      <>
                        <Button size="sm" variant="secondary" onClick={() => updateCallback(cb.id, "completed")}>
                          Done
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => updateCallback(cb.id, "cancelled")}>
                          Cancel
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
