"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LogOut, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { APP_BRAND } from "@/lib/constants";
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
  users: Array<{ id: string; full_name: string; email: string; role: string; clinic_name: string; is_active: boolean }>;
  laboratories: Array<{ id: string; name: string; city: string; license_number: string; approval_status: string }>;
  pharmacies: Array<{ id: string; name: string; city: string; drug_license_number: string; approval_status: string }>;
  auditLogs: Array<{ id: string; action: string; actor_role: string | null; entity_type: string; created_at: string }>;
  contactInquiries: Array<{ id: string; name: string; clinic_name: string | null; city: string | null; phone: string; message: string; created_at: string }>;
  envChecklist: Array<{ key: string; set: boolean; scope: string }>;
}

export default function SuperAdminPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [data, setData] = React.useState<AdminOverview | null>(null);
  const [tab, setTab] = React.useState<"clinics" | "partners" | "users" | "inquiries" | "audit" | "system">("clinics");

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
    return <div className="min-h-screen bg-slate-50 p-10 text-sm text-slate-500">Loading Super Admin console...</div>;
  }

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo href="/admin" />
            <Badge className="border-indigo-200 bg-indigo-50 text-indigo-800">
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
            { label: "Total Patients", value: data.metrics.totalPatients },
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

        <div className="flex flex-wrap gap-2">
          {(
            [
              ["clinics", "Clinics"],
              ["partners", "Labs & Pharmacies"],
              ["users", "Users"],
              ["inquiries", `Inquiries (${data.metrics.contactInquiries})`],
              ["audit", "Audit Logs"],
              ["system", "System Readiness"],
            ] as const
          ).map(([id, label]) => (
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

        {tab === "clinics" && (
          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>Clinic Tenants ({APP_BRAND.name})</CardTitle>
              <CardDescription>Approve, suspend, or deactivate clinics. Every action is logged.</CardDescription>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-y border-slate-100 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Clinic</th>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">City</th>
                    <th className="px-4 py-3">Usage</th>
                    <th className="px-4 py-3">Plan</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.clinics.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-medium">{c.name}</td>
                      <td className="px-4 py-3 font-mono text-xs">{c.clinic_code}</td>
                      <td className="px-4 py-3 text-xs">{c.city}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {c.patient_count} pts · {c.appointment_count} appts · {c.message_count} msgs
                      </td>
                      <td className="px-4 py-3 text-xs">{c.plan_name} ({c.subscription_status})</td>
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
                      <td className="space-x-1.5 px-4 py-3 text-right">
                        {c.status !== "active" && (
                          <Button size="sm" variant="secondary" onClick={() => setClinicStatus(c.id, "active")}>
                            Activate
                          </Button>
                        )}
                        {c.status === "active" && (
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
        )}

        {tab === "partners" && (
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

        {tab === "users" && (
          <Card className="overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Clinic</th>
                  <th className="px-4 py-3">Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-medium">{u.full_name}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{u.email}</td>
                    <td className="px-4 py-3 text-xs capitalize">{u.role.replace("_", " ")}</td>
                    <td className="px-4 py-3 text-xs">{u.clinic_name}</td>
                    <td className="px-4 py-3 text-xs">{u.is_active ? "Yes" : "No"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}

        {tab === "inquiries" && (
          <Card className="overflow-hidden">
            <CardContent className="space-y-3 p-5">
              {data.contactInquiries.map((ci) => (
                <div key={ci.id} className="rounded-lg border border-slate-200 p-4 text-sm">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-slate-900">
                      {ci.name} {ci.clinic_name ? `— ${ci.clinic_name}` : ""}
                    </p>
                    <span className="text-xs text-slate-500">{formatDateTime(ci.created_at)}</span>
                  </div>
                  <p className="text-xs text-slate-500">{ci.city} · {ci.phone}</p>
                  <p className="mt-2 text-slate-700">{ci.message}</p>
                </div>
              ))}
            </CardContent>
          </Card>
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
                    <td className="px-4 py-2.5 font-mono font-medium text-sky-800">{l.action}</td>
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
    </div>
  );
}
