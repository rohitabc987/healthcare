"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LogOut, Plus, ShieldCheck, Stethoscope, X } from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { APP_BRAND, PILOT_FEATURES } from "@/lib/constants";
import { formatCurrencyINR, formatDateTime } from "@/lib/utils";

interface AdminOverview {
  appMode: string;
  whatsappMode: string;
  metrics: {
    totalClinics: number;
    activeClinics: number;
    pendingClinics: number;
    totalPatients: number;
    totalAppointments: number;
    totalMessages: number;
    webhookEventsProcessed: number;
    labPartners: number;
    pharmacyPartners: number;
    totalLabOrders: number;
    totalMedicineOrders: number;
    monthlyRecurringRevenueInr: number;
    openTickets: number;
    contactInquiries: number;
  };
  clinics: Array<{
    id: string;
    clinic_code: string;
    name: string;
    city: string;
    status: string;
    patient_count: number;
    appointment_count: number;
    message_count: number;
    plan_name: string;
    subscription_status: string;
  }>;
  users: Array<{
    id: string;
    full_name: string;
    email: string;
    phone?: string | null;
    role: string;
    clinic_name: string;
    is_active: boolean;
  }>;
  laboratories: Array<{ id: string; name: string; city: string; license_number: string; approval_status: string }>;
  pharmacies: Array<{ id: string; name: string; city: string; drug_license_number: string; approval_status: string }>;
  auditLogs: Array<{ id: string; action: string; actor_role: string | null; entity_type: string; created_at: string }>;
  contactInquiries: Array<{
    id: string;
    name: string;
    clinic_name: string | null;
    city: string | null;
    phone: string;
    email?: string | null;
    message: string;
    status?: string;
    created_at: string;
  }>;
  envChecklist: Array<{ key: string; set: boolean; scope: string }>;
}

const EMPTY_CLINIC_FORM = {
  clinicName: "",
  ownerName: "",
  phone: "",
  specialization: "General Medicine",
  city: "",
  state: "Uttar Pradesh",
  address: "",
  email: "",
  registrationNumber: "",
  consultationFeeInr: 500,
  inquiryId: "",
};

const EMPTY_DOC_FORM = {
  fullName: "",
  phone: "",
  specialization: "General Medicine",
  registrationNumber: "",
  qualification: "MBBS",
  consultationFeeInr: 500,
};

export default function SuperAdminPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [data, setData] = React.useState<AdminOverview | null>(null);
  const [tab, setTab] = React.useState<
    "clinics" | "inquiries" | "users" | "partners" | "audit" | "system"
  >("clinics");

  const [showOnboard, setShowOnboard] = React.useState(false);
  const [savingClinic, setSavingClinic] = React.useState(false);
  const [clinicForm, setClinicForm] = React.useState(EMPTY_CLINIC_FORM);

  const [docModalClinic, setDocModalClinic] = React.useState<{
    id: string;
    name: string;
  } | null>(null);
  const [savingDoc, setSavingDoc] = React.useState(false);
  const [docForm, setDocForm] = React.useState(EMPTY_DOC_FORM);

  const load = React.useCallback(async () => {
    const res = await fetch("/api/admin/overview");
    if (res.status === 401 || res.status === 403) {
      router.push("/login");
      return;
    }
    if (res.ok) setData(await res.json());
  }, [router]);

  React.useEffect(() => {
    load();
  }, [load]);

  async function handleOnboardClinic(e: React.FormEvent) {
    e.preventDefault();
    setSavingClinic(true);
    try {
      const res = await fetch("/api/admin/clinics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...clinicForm,
          consultationFeeInr: Number(clinicForm.consultationFeeInr) || 500,
          inquiryId: clinicForm.inquiryId || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not onboard clinic.", "error");
        return;
      }
      showToast(
        `Onboarded ${json.clinic.name}! QR Code: ${json.clinic.clinic_code}. Owner can now log in via OTP on +${json.ownerPhone}.`,
        "success"
      );
      setClinicForm(EMPTY_CLINIC_FORM);
      setShowOnboard(false);
      load();
    } finally {
      setSavingClinic(false);
    }
  }

  async function handleAddDoctor(e: React.FormEvent) {
    e.preventDefault();
    if (!docModalClinic) return;
    setSavingDoc(true);
    try {
      const res = await fetch(`/api/admin/clinics/${docModalClinic.id}/doctors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...docForm,
          consultationFeeInr: Number(docForm.consultationFeeInr) || 500,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not add doctor.", "error");
        return;
      }
      showToast(
        `${json.doctor.full_name} added to ${docModalClinic.name}. OTP login enabled on +${json.userPhone}.`,
        "success"
      );
      setDocForm(EMPTY_DOC_FORM);
      setDocModalClinic(null);
      load();
    } finally {
      setSavingDoc(false);
    }
  }

  function startOnboardFromInquiry(inq: AdminOverview["contactInquiries"][number]) {
    setClinicForm({
      ...EMPTY_CLINIC_FORM,
      clinicName: inq.clinic_name || "",
      ownerName: inq.name || "",
      phone: inq.phone || "",
      city: inq.city || "",
      email: inq.email || "",
      inquiryId: inq.id,
    });
    setTab("clinics");
    setShowOnboard(true);
  }

  async function setClinicStatus(id: string, status: string) {
    const res = await fetch(`/api/admin/clinics/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(`Clinic marked ${status}. Action logged.`, "success");
      load();
    }
  }

  async function setPartnerStatus(
    partnerType: "laboratory" | "pharmacy",
    partnerId: string,
    approvalStatus: "approved" | "suspended"
  ) {
    const res = await fetch("/api/admin/partners", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ partnerType, partnerId, approvalStatus }),
    });
    if (res.ok) {
      showToast(`Partner ${approvalStatus}.`, "success");
      load();
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-slate-50 p-10 text-sm text-slate-500">
        Loading Super Admin console...
      </div>
    );
  }

  const tabs: Array<[typeof tab, string]> = [
    ["clinics", "Clinics & Onboarding"],
    ["inquiries", `Enquiries (${data.metrics.contactInquiries})`],
    ["users", "Users"],
    ...(PILOT_FEATURES.marketplaceModules
      ? ([["partners", "Labs & Pharmacies"]] as Array<[typeof tab, string]>)
      : []),
    ["audit", "Audit Logs"],
    ["system", "System Readiness"],
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo href="/admin" />
            <Badge className="border-blue-200 bg-blue-50 text-blue-800">
              <ShieldCheck className="h-3 w-3" />
              Super Admin
            </Badge>
            {data.appMode === "demo" && <DemoBadge />}
          </div>
          <Button variant="outline" size="sm" onClick={logout}>
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 p-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: "Total Clinics", value: data.metrics.totalClinics },
            { label: "Active Clinics", value: data.metrics.activeClinics },
            { label: "Enquiries", value: data.metrics.contactInquiries },
            { label: "WhatsApp Messages", value: data.metrics.totalMessages },
            { label: "Est. MRR", value: formatCurrencyINR(data.metrics.monthlyRecurringRevenueInr) },
          ].map((k) => (
            <Card key={k.label}>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">{k.label}</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{k.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {tabs.map(([id, label]) => (
              <Button
                key={id}
                size="sm"
                variant={tab === id ? "default" : "outline"}
                onClick={() => setTab(id)}
              >
                {label}
              </Button>
            ))}
          </div>

          <Button
            size="sm"
            onClick={() => {
              setTab("clinics");
              setClinicForm(EMPTY_CLINIC_FORM);
              setShowOnboard(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Onboard Clinic
          </Button>
        </div>

        {tab === "clinics" && (
          <div className="space-y-6">
            {showOnboard && (
              <Card className="border-blue-200 bg-blue-50/40">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Onboard a New Clinic</CardTitle>
                    <CardDescription>
                      Creates the clinic workspace, unique WhatsApp QR code, and owner doctor account (Mobile OTP login).
                    </CardDescription>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowOnboard(false)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-white"
                    aria-label="Close onboarding form"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleOnboardClinic} className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <Label htmlFor="adm-clinic-name">Clinic Name *</Label>
                      <Input
                        id="adm-clinic-name"
                        required
                        placeholder="e.g. Verma Care Clinic"
                        value={clinicForm.clinicName}
                        onChange={(e) => setClinicForm({ ...clinicForm, clinicName: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="adm-owner-name">Owner / Lead Doctor *</Label>
                      <Input
                        id="adm-owner-name"
                        required
                        placeholder="Dr. Full Name"
                        value={clinicForm.ownerName}
                        onChange={(e) => setClinicForm({ ...clinicForm, ownerName: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="adm-phone">Owner Mobile (OTP Login) *</Label>
                      <Input
                        id="adm-phone"
                        type="tel"
                        required
                        placeholder="+91 98XXXXXXXX"
                        value={clinicForm.phone}
                        onChange={(e) => setClinicForm({ ...clinicForm, phone: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="adm-spec">Specialization *</Label>
                      <Input
                        id="adm-spec"
                        required
                        value={clinicForm.specialization}
                        onChange={(e) => setClinicForm({ ...clinicForm, specialization: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="adm-city">City *</Label>
                      <Input
                        id="adm-city"
                        required
                        placeholder="City"
                        value={clinicForm.city}
                        onChange={(e) => setClinicForm({ ...clinicForm, city: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="adm-state">State *</Label>
                      <Input
                        id="adm-state"
                        required
                        value={clinicForm.state}
                        onChange={(e) => setClinicForm({ ...clinicForm, state: e.target.value })}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Label htmlFor="adm-addr">Clinic Address *</Label>
                      <Input
                        id="adm-addr"
                        required
                        placeholder="Street, Locality, Landmark, PIN"
                        value={clinicForm.address}
                        onChange={(e) => setClinicForm({ ...clinicForm, address: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="adm-email">Email (optional)</Label>
                      <Input
                        id="adm-email"
                        type="email"
                        placeholder="clinic@example.com"
                        value={clinicForm.email}
                        onChange={(e) => setClinicForm({ ...clinicForm, email: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="adm-reg">Reg. No. (optional)</Label>
                      <Input
                        id="adm-reg"
                        placeholder="Medical Council No."
                        value={clinicForm.registrationNumber}
                        onChange={(e) => setClinicForm({ ...clinicForm, registrationNumber: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="adm-fee">Consultation Fee (INR)</Label>
                      <Input
                        id="adm-fee"
                        type="number"
                        min={0}
                        value={clinicForm.consultationFeeInr}
                        onChange={(e) => setClinicForm({ ...clinicForm, consultationFeeInr: Number(e.target.value) })}
                      />
                    </div>
                    <div className="flex items-end justify-end gap-2">
                      <Button type="button" variant="outline" onClick={() => setShowOnboard(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" disabled={savingClinic}>
                        {savingClinic ? "Onboarding..." : "Create Clinic"}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}

            <Card className="overflow-hidden">
              <CardHeader>
                <CardTitle>Clinic Tenants ({APP_BRAND.name})</CardTitle>
                <CardDescription>
                  Only Super Admins can onboard new clinics during the pilot. Every action is logged.
                </CardDescription>
              </CardHeader>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-y border-slate-100 bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Clinic</th>
                      <th className="px-4 py-3">QR Code</th>
                      <th className="px-4 py-3">City</th>
                      <th className="px-4 py-3">Usage</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.clinics.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-3 font-medium text-slate-900">{c.name}</td>
                        <td className="px-4 py-3 font-mono text-xs text-blue-700">{c.clinic_code}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">{c.city}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {c.patient_count} pts · {c.appointment_count} appts · {c.message_count} msgs
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            className={
                              c.status === "active"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : "border-rose-200 bg-rose-50 text-rose-700"
                            }
                          >
                            {c.status}
                          </Badge>
                        </td>
                        <td className="space-x-1.5 whitespace-nowrap px-4 py-3 text-right">
                          <Button
                            size="sm"
                            variant="soft"
                            onClick={() => setDocModalClinic({ id: c.id, name: c.name })}
                          >
                            <Stethoscope className="h-3.5 w-3.5" />
                            Add Doctor
                          </Button>
                          {c.status !== "active" ? (
                            <Button size="sm" variant="secondary" onClick={() => setClinicStatus(c.id, "active")}>
                              Activate
                            </Button>
                          ) : (
                            <Button size="sm" variant="outline" onClick={() => setClinicStatus(c.id, "suspended")}>
                              Suspend
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {tab === "inquiries" && (
          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>Demo Enquiries</CardTitle>
              <CardDescription>
                Review incoming clinic demo requests and onboard approved clinics in one click.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 p-5">
              {data.contactInquiries.length === 0 ? (
                <p className="text-sm text-slate-500">No enquiries submitted yet.</p>
              ) : (
                data.contactInquiries.map((ci) => (
                  <div
                    key={ci.id}
                    className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 p-4 text-sm"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-slate-900">
                          {ci.name} {ci.clinic_name ? `— ${ci.clinic_name}` : ""}
                        </p>
                        {ci.status === "closed" && (
                          <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">
                            Onboarded
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        {ci.city || "—"} · {ci.phone} · {formatDateTime(ci.created_at)}
                      </p>
                      <p className="text-slate-700">{ci.message}</p>
                    </div>
                    {ci.status !== "closed" && (
                      <Button size="sm" onClick={() => startOnboardFromInquiry(ci)}>
                        Onboard Clinic
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}

        {tab === "users" && (
          <Card className="overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Mobile / Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Clinic</th>
                  <th className="px-4 py-3">Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-medium">{u.full_name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {u.phone ? `+${u.phone}` : u.email}
                    </td>
                    <td className="px-4 py-3 text-xs capitalize">{u.role.replace("_", " ")}</td>
                    <td className="px-4 py-3 text-xs">{u.clinic_name}</td>
                    <td className="px-4 py-3 text-xs">{u.is_active ? "Yes" : "No"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}

        {tab === "partners" && PILOT_FEATURES.marketplaceModules && (
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Diagnostic Laboratories</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {data.laboratories.map((l) => (
                  <div key={l.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">{l.name}</p>
                      <p className="text-slate-500">{l.city} · License: {l.license_number}</p>
                    </div>
                    <Button
                      size="sm"
                      variant={l.approval_status === "approved" ? "outline" : "secondary"}
                      onClick={() =>
                        setPartnerStatus(
                          "laboratory",
                          l.id,
                          l.approval_status === "approved" ? "suspended" : "approved"
                        )
                      }
                    >
                      {l.approval_status === "approved" ? "Suspend" : "Approve"}
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Licensed Pharmacies</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {data.pharmacies.map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">{p.name}</p>
                      <p className="text-slate-500">{p.city} · DL: {p.drug_license_number}</p>
                    </div>
                    <Button
                      size="sm"
                      variant={p.approval_status === "approved" ? "outline" : "secondary"}
                      onClick={() =>
                        setPartnerStatus(
                          "pharmacy",
                          p.id,
                          p.approval_status === "approved" ? "suspended" : "approved"
                        )
                      }
                    >
                      {p.approval_status === "approved" ? "Suspend" : "Approve"}
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}

        {tab === "audit" && (
          <Card className="overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Actor Role</th>
                  <th className="px-4 py-3">Entity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.auditLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-2.5 text-slate-500">{formatDateTime(l.created_at)}</td>
                    <td className="px-4 py-2.5 font-mono font-medium text-blue-800">{l.action}</td>
                    <td className="px-4 py-2.5">{l.actor_role || "system"}</td>
                    <td className="px-4 py-2.5">{l.entity_type}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}

        {tab === "system" && (
          <Card>
            <CardHeader>
              <CardTitle>Production Environment Readiness</CardTitle>
              <CardDescription>
                Shows presence (never secret values) of required environment variables.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {data.envChecklist.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  <span className="font-mono text-slate-800">{item.key}</span>
                  <Badge
                    className={
                      item.set
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-amber-200 bg-amber-50 text-amber-800"
                    }
                  >
                    {item.set ? "Set" : "Missing"}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </main>

      {/* Add Doctor Modal */}
      {docModalClinic && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <Card className="w-full max-w-lg rounded-3xl shadow-2xl">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Add Doctor to {docModalClinic.name}</CardTitle>
                <CardDescription>
                  Doctor will sign in with this mobile number via OTP.
                </CardDescription>
              </div>
              <button
                type="button"
                onClick={() => setDocModalClinic(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddDoctor} className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label>Doctor Full Name *</Label>
                  <Input
                    required
                    placeholder="Dr. Full Name"
                    value={docForm.fullName}
                    onChange={(e) => setDocForm({ ...docForm, fullName: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Mobile Number (OTP Login) *</Label>
                  <Input
                    type="tel"
                    required
                    placeholder="+91 98XXXXXXXX"
                    value={docForm.phone}
                    onChange={(e) => setDocForm({ ...docForm, phone: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Specialization *</Label>
                  <Input
                    required
                    value={docForm.specialization}
                    onChange={(e) => setDocForm({ ...docForm, specialization: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Qualification</Label>
                  <Input
                    value={docForm.qualification}
                    onChange={(e) => setDocForm({ ...docForm, qualification: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Fee (INR)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={docForm.consultationFeeInr}
                    onChange={(e) => setDocForm({ ...docForm, consultationFeeInr: Number(e.target.value) })}
                  />
                </div>
                <div className="flex justify-end gap-2 sm:col-span-2">
                  <Button type="button" variant="outline" onClick={() => setDocModalClinic(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={savingDoc}>
                    {savingDoc ? "Adding..." : "Add Doctor"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
