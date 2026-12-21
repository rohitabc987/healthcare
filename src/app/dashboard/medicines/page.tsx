"use client";

import * as React from "react";
import { Pill, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { MEDICINE_ORDER_STATUS_META, type MedicineOrderStatus } from "@/lib/constants";
import { formatCurrencyINR } from "@/lib/utils";

interface MedicineOrderRow {
  id: string;
  patient_name: string;
  pharmacy_name: string;
  status: MedicineOrderStatus;
  quoted_amount_inr: number | null;
  delivery_address: string | null;
  notes: string | null;
  items: Array<{ id: string; medicine_name: string; quantity: number }>;
}

export default function MedicinesPage() {
  const { showToast } = useToast();
  const [orders, setOrders] = React.useState<MedicineOrderRow[]>([]);
  const [pharmacies, setPharmacies] = React.useState<Array<{ id: string; name: string; city: string; drug_license_number: string }>>([]);
  const [patients, setPatients] = React.useState<Array<{ id: string; full_name: string }>>([]);
  const [showNew, setShowNew] = React.useState(false);
  const [form, setForm] = React.useState({
    patientId: "",
    pharmacyId: "",
    prescriptionReference: "",
    deliveryAddress: "",
    medicineName: "",
    quantity: 1,
    prescriptionVerifiedConfirmed: false,
  });

  const load = React.useCallback(async () => {
    const [oRes, phRes, pRes] = await Promise.all([
      fetch("/api/medicine-orders"),
      fetch("/api/pharmacies"),
      fetch("/api/patients"),
    ]);
    if (oRes.ok) setOrders((await oRes.json()).orders || []);
    if (phRes.ok) {
      const ph = await phRes.json();
      setPharmacies(ph.pharmacies || []);
      if (!form.pharmacyId && ph.pharmacies?.[0]) {
        setForm((prev) => ({ ...prev, pharmacyId: ph.pharmacies[0].id }));
      }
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/medicine-orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        patientId: form.patientId,
        pharmacyId: form.pharmacyId,
        prescriptionReference: form.prescriptionReference,
        deliveryAddress: form.deliveryAddress,
        prescriptionVerifiedConfirmed: form.prescriptionVerifiedConfirmed,
        items: [{ medicineName: form.medicineName, quantity: Number(form.quantity) }],
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || "Could not create order request.", "error");
      return;
    }
    showToast("Medicine request sent for pharmacist verification.", "success");
    setShowNew(false);
    setForm({
      ...form,
      prescriptionReference: "",
      deliveryAddress: "",
      medicineName: "",
      quantity: 1,
      prescriptionVerifiedConfirmed: false,
    });
    load();
  }

  async function updateStatus(id: string, status: MedicineOrderStatus) {
    const res = await fetch(`/api/medicine-orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, patientApproved: status === "confirmed" }),
    });
    if (res.ok) {
      showToast("Order status updated.", "success");
      load();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Medicine Orders</h1>
          <p className="text-sm text-slate-500">
            Prescription-based fulfilment strictly through licensed pharmacies.
          </p>
        </div>
        <Button onClick={() => setShowNew((v) => !v)}>
          <Plus className="h-4 w-4" />
          New Prescription Order
        </Button>
      </div>

      {showNew && (
        <Card>
          <CardContent className="p-5">
            <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Patient *</Label>
                <Select value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })}>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>{p.full_name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Licensed Partner Pharmacy *</Label>
                <Select value={form.pharmacyId} onChange={(e) => setForm({ ...form, pharmacyId: e.target.value })}>
                  {pharmacies.map((ph) => (
                    <option key={ph.id} value={ph.id}>
                      {ph.name} ({ph.city}) — DL: {ph.drug_license_number}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Prescription Reference / Doctor Rx ID *</Label>
                <Input required placeholder="e.g. RX-2026-104 (verified)" value={form.prescriptionReference} onChange={(e) => setForm({ ...form, prescriptionReference: e.target.value })} />
              </div>
              <div>
                <Label>Delivery Address *</Label>
                <Input required placeholder="Locality, City" value={form.deliveryAddress} onChange={(e) => setForm({ ...form, deliveryAddress: e.target.value })} />
              </div>
              <div>
                <Label>Item / Prescription Summary *</Label>
                <Input required placeholder="Per attached verified prescription" value={form.medicineName} onChange={(e) => setForm({ ...form, medicineName: e.target.value })} />
              </div>
              <div>
                <Label>Quantity</Label>
                <Input type="number" min={1} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.prescriptionVerifiedConfirmed}
                    onChange={(e) =>
                      setForm({ ...form, prescriptionVerifiedConfirmed: e.target.checked })
                    }
                  />
                  Confirm valid practitioner prescription is available for pharmacist check
                </label>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setShowNew(false)}>Cancel</Button>
                  <Button type="submit">Submit for Verification</Button>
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
                <th className="px-4 py-3">Licensed Pharmacy</th>
                <th className="px-4 py-3">Items / Ref</th>
                <th className="px-4 py-3">Quote</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium">{o.patient_name}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{o.pharmacy_name}</td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {o.items.map((i) => `${i.medicine_name} (×${i.quantity})`).join(", ")}
                  </td>
                  <td className="px-4 py-3 font-medium">
                    {o.quoted_amount_inr ? formatCurrencyINR(o.quoted_amount_inr) : "Pending quote"}
                  </td>
                  <td className="px-4 py-3">
                    <Badge className={MEDICINE_ORDER_STATUS_META[o.status].badge}>
                      {MEDICINE_ORDER_STATUS_META[o.status].label}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Select
                      className="inline-block h-8 w-48 text-xs"
                      value={o.status}
                      onChange={(e) => updateStatus(o.id, e.target.value as MedicineOrderStatus)}
                    >
                      {Object.entries(MEDICINE_ORDER_STATUS_META).map(([k, v]) => (
                        <option key={k} value={k}>{v.label}</option>
                      ))}
                    </Select>
                  </td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    <Pill className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                    No prescription orders submitted yet.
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
