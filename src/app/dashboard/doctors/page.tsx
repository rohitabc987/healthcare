"use client";

import * as React from "react";
import { Plus, Stethoscope } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { formatCurrencyINR } from "@/lib/utils";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface DoctorRow {
  id: string;
  full_name: string;
  registration_number: string | null;
  specialization: string;
  qualification: string | null;
  consultation_fee_inr: number;
  is_active: boolean;
  availability: Array<{ id: string; day_of_week: number; start_time: string; end_time: string }>;
}

export default function DoctorsPage() {
  const { showToast } = useToast();
  const [doctors, setDoctors] = React.useState<DoctorRow[]>([]);
  const [showAdd, setShowAdd] = React.useState(false);
  const [form, setForm] = React.useState({
    fullName: "",
    specialization: "General Medicine",
    registrationNumber: "",
    qualification: "MBBS",
    consultationFeeInr: 500,
  });

  const load = React.useCallback(async () => {
    const res = await fetch("/api/doctors");
    if (res.ok) {
      const json = await res.json();
      setDoctors(json.doctors || []);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/doctors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        consultationFeeInr: Number(form.consultationFeeInr),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || "Only Clinic Owners can add doctors.", "error");
      return;
    }
    showToast("Doctor added with default availability.", "success");
    setShowAdd(false);
    setForm({
      fullName: "",
      specialization: "General Medicine",
      registrationNumber: "",
      qualification: "MBBS",
      consultationFeeInr: 500,
    });
    load();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Doctors</h1>
          <p className="text-sm text-slate-500">
            Manage registered doctors, credentials, fees, and consultation schedules.
          </p>
        </div>
        <Button onClick={() => setShowAdd((v) => !v)}>
          <Plus className="h-4 w-4" />
          Add Doctor
        </Button>
      </div>

      {showAdd && (
        <Card>
          <CardContent className="p-5">
            <form onSubmit={handleAdd} className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label>Full Name *</Label>
                <Input required placeholder="Dr. Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
              </div>
              <div>
                <Label>Specialization *</Label>
                <Input required value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} />
              </div>
              <div>
                <Label>Medical Council Reg. No.</Label>
                <Input placeholder="e.g. UPMC-54321" value={form.registrationNumber} onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })} />
              </div>
              <div>
                <Label>Qualification</Label>
                <Input value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} />
              </div>
              <div>
                <Label>Consultation Fee (INR)</Label>
                <Input type="number" min={0} value={form.consultationFeeInr} onChange={(e) => setForm({ ...form, consultationFeeInr: Number(e.target.value) })} />
              </div>
              <div className="flex items-end justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
                <Button type="submit">Save Doctor</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {doctors.map((d) => (
          <Card key={d.id}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                    <Stethoscope className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">{d.full_name}</h2>
                    <p className="text-xs text-slate-600">{d.specialization}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {d.qualification || "—"} · Reg: {d.registration_number || "Pending"}
                    </p>
                  </div>
                </div>
                <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">
                  {formatCurrencyINR(d.consultation_fee_inr)}
                </Badge>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                {d.availability.map((slot) => (
                  <span
                    key={slot.id}
                    className="rounded-md bg-slate-100 px-2 py-1 text-[11px] text-slate-700"
                  >
                    {DAY_NAMES[slot.day_of_week]} {slot.start_time}–{slot.end_time}
                  </span>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
