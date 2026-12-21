"use client";

import * as React from "react";
import { Copy, Download, ExternalLink, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { formatCurrencyINR } from "@/lib/utils";

interface QrPayload {
  clinicCode: string;
  clinicName: string;
  city: string;
  whatsappUrl: string;
  prefillText: string;
  qrDataUrl: string;
}

export default function SettingsPage() {
  const { showToast } = useToast();
  const [qr, setQr] = React.useState<QrPayload | null>(null);
  const [planName, setPlanName] = React.useState("");
  const [planPrice, setPlanPrice] = React.useState(0);
  const [subStatus, setSubStatus] = React.useState("");
  const [form, setForm] = React.useState({
    name: "",
    city: "",
    address: "",
    phone: "",
    specialization: "",
    reminder_hours_before: 24,
    slot_duration_minutes: 15,
    allow_overlapping_appointments: false,
    whatsapp_phone_number_id: "",
  });

  React.useEffect(() => {
    Promise.all([fetch("/api/clinic/settings"), fetch("/api/clinic/qr")]).then(
      async ([sRes, qRes]) => {
        if (sRes.ok) {
          const s = await sRes.json();
          setForm({
            name: s.clinic.name,
            city: s.clinic.city,
            address: s.clinic.address,
            phone: s.clinic.phone,
            specialization: s.clinic.specialization,
            reminder_hours_before: s.clinic.reminder_hours_before,
            slot_duration_minutes: s.clinic.slot_duration_minutes,
            allow_overlapping_appointments: s.clinic.allow_overlapping_appointments,
            whatsapp_phone_number_id: s.clinic.whatsapp_phone_number_id || "",
          });
          setPlanName(s.plan?.name || "Trial");
          setPlanPrice(s.plan?.monthly_price_inr || 0);
          setSubStatus(s.subscription?.status || "trial");
        }
        if (qRes.ok) setQr(await qRes.json());
      }
    );
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/clinic/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        reminder_hours_before: Number(form.reminder_hours_before),
        slot_duration_minutes: Number(form.slot_duration_minutes),
        whatsapp_phone_number_id: form.whatsapp_phone_number_id || null,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || "Only Clinic Owners can update clinic settings.", "error");
      return;
    }
    showToast("Clinic settings saved.", "success");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings & Clinic QR Code</h1>
        <p className="text-sm text-slate-500">
          Print your clinic-specific WhatsApp QR standee and configure scheduling & reminder rules.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Clinic QR Code Card */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Unique WhatsApp QR Code</CardTitle>
            <CardDescription>
              Patients scan this code at reception to connect exclusively with your clinic.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center text-center">
            {qr ? (
              <>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qr.qrDataUrl}
                    alt={`WhatsApp QR code for ${qr.clinicName}`}
                    className="h-56 w-56"
                  />
                </div>
                <p className="mt-4 font-mono text-sm font-bold text-sky-800">
                  {qr.clinicCode}
                </p>
                <p className="mt-1 max-w-xs break-all text-xs text-slate-500">
                  Prefill text: &ldquo;{qr.prefillText}&rdquo;
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <a href={qr.qrDataUrl} download={`${qr.clinicCode}-whatsapp-qr.png`}>
                    <Button size="sm">
                      <Download className="h-3.5 w-3.5" />
                      Download PNG
                    </Button>
                  </a>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(qr.whatsappUrl);
                      showToast("WhatsApp link copied.", "success");
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Link
                  </Button>
                  <a href={qr.whatsappUrl} target="_blank" rel="noopener noreferrer">
                    <Button size="sm" variant="ghost">
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open wa.me
                    </Button>
                  </a>
                </div>
              </>
            ) : (
              <div className="h-64 w-64 animate-pulse rounded-xl bg-slate-200" />
            )}
          </CardContent>
        </Card>

        {/* Settings Form */}
        <div className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>Clinic Profile & Automation</CardTitle>
              <CardDescription>
                Configure reminder lead time, appointment conflict rules, and optional dedicated WhatsApp Phone Number ID.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label>Clinic Name</Label>
                  <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </div>
                <div>
                  <Label>Specialization</Label>
                  <Input value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} />
                </div>
                <div>
                  <Label>City</Label>
                  <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                </div>
                <div>
                  <Label>Phone</Label>
                  <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
                <div className="sm:col-span-2">
                  <Label>Address</Label>
                  <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                </div>
                <div>
                  <Label>Follow-up Reminder Lead Time (hours)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={168}
                    value={form.reminder_hours_before}
                    onChange={(e) => setForm({ ...form, reminder_hours_before: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <Label>Default Slot Duration (minutes)</Label>
                  <Input
                    type="number"
                    min={5}
                    max={120}
                    value={form.slot_duration_minutes}
                    onChange={(e) => setForm({ ...form, slot_duration_minutes: Number(e.target.value) })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label>Dedicated WhatsApp Phone Number ID (Optional — future per-clinic number)</Label>
                  <Input
                    placeholder="Leave blank to use central platform WhatsApp number"
                    value={form.whatsapp_phone_number_id}
                    onChange={(e) => setForm({ ...form, whatsapp_phone_number_id: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={form.allow_overlapping_appointments}
                      onChange={(e) =>
                        setForm({ ...form, allow_overlapping_appointments: e.target.checked })
                      }
                    />
                    Allow overlapping appointments for the same doctor (recommended: unchecked)
                  </label>
                </div>
                <div className="sm:col-span-2">
                  <Button type="submit">
                    <Save className="h-4 w-4" />
                    Save Settings
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Subscription Plan</CardTitle>
                <CardDescription>Current clinic billing tier.</CardDescription>
              </div>
              <Badge className="border-emerald-200 bg-emerald-50 capitalize text-emerald-700">
                {subStatus}
              </Badge>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <div>
                <p className="text-base font-bold text-slate-900">{planName}</p>
                <p className="text-xs text-slate-500">
                  {formatCurrencyINR(planPrice)} / month
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
