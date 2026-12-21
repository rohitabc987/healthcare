"use client";

import * as React from "react";
import { FlaskConical, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { LAB_ORDER_STATUS_META, type LabOrderStatus } from "@/lib/constants";
import { formatCurrencyINR, formatDate, todayIsoDate } from "@/lib/utils";

interface LabDef {
  id: string;
  name: string;
  city: string;
  accreditation: string | null;
  tests: Array<{ id: string; code: string; name: string; price_inr: number; requires_authorization: boolean }>;
}

interface LabOrderRow {
  id: string;
  patient_name: string;
  laboratory_name: string;
  collection_type: string;
  preferred_date: string;
  status: LabOrderStatus;
  total_amount_inr: number;
  items: Array<{ id: string; test_name_snapshot: string; price_inr: number }>;
}

export default function LabsPage() {
  const { showToast } = useToast();
  const [labs, setLabs] = React.useState<LabDef[]>([]);
  const [orders, setOrders] = React.useState<LabOrderRow[]>([]);
  const [patients, setPatients] = React.useState<Array<{ id: string; full_name: string }>>([]);
  const [showNew, setShowNew] = React.useState(false);
  const [selectedLabId, setSelectedLabId] = React.useState("");
  const [selectedTestIds, setSelectedTestIds] = React.useState<string[]>([]);
  const [form, setForm] = React.useState({
    patientId: "",
    collectionType: "home_collection",
    preferredDate: todayIsoDate(),
    clinicalAuthorizationConfirmed: false,
    notes: "",
  });

  const load = React.useCallback(async () => {
    const [lRes, oRes, pRes] = await Promise.all([
      fetch("/api/labs"),
      fetch("/api/lab-orders"),
      fetch("/api/patients"),
    ]);
    if (lRes.ok) {
      const l = await lRes.json();
      setLabs(l.laboratories || []);
      if (!selectedLabId && l.laboratories?.[0]) setSelectedLabId(l.laboratories[0].id);
    }
    if (oRes.ok) {
      const o = await oRes.json();
      setOrders(o.orders || []);
    }
    if (pRes.ok) {
      const p = await pRes.json();
      setPatients(p.patients || []);
      if (!form.patientId && p.patients?.[0]) {
        setForm((prev) => ({ ...prev, patientId: p.patients[0].id }));
      }
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => {
    load();
  }, [load]);

  const activeLab = labs.find((l) => l.id === selectedLabId);

  function toggleTest(testId: string) {
    setSelectedTestIds((prev) =>
      prev.includes(testId) ? prev.filter((id) => id !== testId) : [...prev, testId]
    );
  }

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedLabId || selectedTestIds.length === 0) {
      showToast("Select a laboratory and at least one test.", "error");
      return;
    }
    const res = await fetch("/api/lab-orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        laboratoryId: selectedLabId,
        testIds: selectedTestIds,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || "Could not place lab booking.", "error");
      return;
    }
    showToast("Lab booking request created (manual partner confirmation).", "success");
    setShowNew(false);
    setSelectedTestIds([]);
    load();
  }

  async function updateStatus(id: string, status: LabOrderStatus) {
    const res = await fetch(`/api/lab-orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast("Lab booking status updated.", "success");
      load();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Diagnostic Lab Bookings</h1>
          <p className="text-sm text-slate-500">
            Manual confirmation workflow with approved local laboratories.
          </p>
        </div>
        <Button onClick={() => setShowNew((v) => !v)}>
          <Plus className="h-4 w-4" />
          New Lab Booking
        </Button>
      </div>

      {showNew && (
        <Card>
          <CardContent className="p-5">
            <form onSubmit={handleBook} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-4">
                <div>
                  <Label>Patient *</Label>
                  <Select value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })}>
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>{p.full_name}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Approved Laboratory *</Label>
                  <Select
                    value={selectedLabId}
                    onChange={(e) => {
                      setSelectedLabId(e.target.value);
                      setSelectedTestIds([]);
                    }}
                  >
                    {labs.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name} ({l.city})
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Collection Type</Label>
                  <Select
                    value={form.collectionType}
                    onChange={(e) => setForm({ ...form, collectionType: e.target.value })}
                  >
                    <option value="home_collection">Home Collection</option>
                    <option value="lab_visit">Lab Visit</option>
                  </Select>
                </div>
                <div>
                  <Label>Preferred Date *</Label>
                  <Input
                    type="date"
                    value={form.preferredDate}
                    onChange={(e) => setForm({ ...form, preferredDate: e.target.value })}
                  />
                </div>
              </div>

              {activeLab && (
                <div>
                  <Label>Select Diagnostic Tests *</Label>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {activeLab.tests.map((t) => (
                      <label
                        key={t.id}
                        className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 text-xs hover:bg-slate-50"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={selectedTestIds.includes(t.id)}
                            onChange={() => toggleTest(t.id)}
                          />
                          <span>
                            <strong>{t.name}</strong>
                            {t.requires_authorization && (
                              <span className="ml-1 text-amber-700">(Rx/Auth req.)</span>
                            )}
                          </span>
                        </span>
                        <span className="font-semibold">{formatCurrencyINR(t.price_inr)}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.clinicalAuthorizationConfirmed}
                    onChange={(e) =>
                      setForm({ ...form, clinicalAuthorizationConfirmed: e.target.checked })
                    }
                  />
                  Confirm clinical authorization by a registered medical practitioner
                </label>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setShowNew(false)}>Cancel</Button>
                  <Button type="submit">Submit Booking Request</Button>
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
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Laboratory</th>
                <th className="px-4 py-3">Tests</th>
                <th className="px-4 py-3">Collection / Date</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium">{o.patient_name}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{o.laboratory_name}</td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {o.items.map((i) => i.test_name_snapshot).join(", ")}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {o.collection_type.replace("_", " ")} · {formatDate(o.preferred_date)}
                  </td>
                  <td className="px-4 py-3 font-medium">{formatCurrencyINR(o.total_amount_inr)}</td>
                  <td className="px-4 py-3">
                    <Badge className={LAB_ORDER_STATUS_META[o.status].badge}>
                      {LAB_ORDER_STATUS_META[o.status].label}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Select
                      className="inline-block h-8 w-44 text-xs"
                      value={o.status}
                      onChange={(e) => updateStatus(o.id, e.target.value as LabOrderStatus)}
                    >
                      {Object.entries(LAB_ORDER_STATUS_META).map(([k, v]) => (
                        <option key={k} value={k}>{v.label}</option>
                      ))}
                    </Select>
                  </td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    <FlaskConical className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                    No lab booking requests yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
