"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LogOut, ShieldCheck, ShieldOff } from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/utils";

interface PortalData {
  profile: { id: string; full_name: string; phone: string } | null;
  clinics: Array<{
    id: string;
    clinic_id: string;
    patient_id: string;
    clinic_name: string;
    clinic_city: string;
    clinic_patient_code: string;
    whatsapp_consent: string;
  }>;
  appointments: Array<{
    id: string;
    clinic_name: string;
    doctor_name: string;
    appointment_date: string;
    start_time: string;
    status: string;
  }>;
  followups: Array<{
    id: string;
    clinic_name: string;
    followup_date: string;
    reason_summary: string;
    status: string;
  }>;
}

export default function PatientPortalPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [data, setData] = React.useState<PortalData | null>(null);
  const [linkStatus, setLinkStatus] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
    if (token) {
      const vRes = await fetch(`/api/patient-portal/verify-link?token=${encodeURIComponent(token)}`);
      const vJson = await vRes.json();
      if (!vRes.ok) {
        setLinkStatus(vJson.error || "Invalid or expired portal link.");
        return;
      }
      setLinkStatus(vJson.message || "Link verified. Please sign in to continue.");
    }
    const res = await fetch("/api/patient-portal");
    if (res.status === 401 || res.status === 403) {
      router.push("/login");
      return;
    }
    if (res.ok) setData(await res.json());
  }, [router]);

  React.useEffect(() => {
    load();
  }, [load]);

  async function toggleConsent(clinicId: string, patientId: string, next: "granted" | "withdrawn") {
    const res = await fetch("/api/patient-portal", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clinicId, patientId, status: next }),
    });
    if (res.ok) {
      showToast(
        next === "withdrawn"
          ? "WhatsApp consent withdrawn for this clinic."
          : "WhatsApp consent enabled for this clinic.",
        "success"
      );
      load();
    }
  }

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <BrandLogo href="/patient-portal" />
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              await fetch("/api/auth/logout", { method: "POST" });
              router.push("/login");
            }}
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 p-6">
        {linkStatus && (
          <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
            {linkStatus}
          </div>
        )}
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome, {data?.profile?.full_name || "Patient"}
          </h1>
          <p className="text-sm text-slate-500">
            Optional patient portal — manage clinic communication consent and view your scheduled visits.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Connected Clinics & WhatsApp Consent</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data?.clinics.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
              >
                <div>
                  <p className="font-semibold text-slate-900">{c.clinic_name}</p>
                  <p className="text-xs text-slate-500">
                    {c.clinic_city} · Patient Code: {c.clinic_patient_code}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    className={
                      c.whatsapp_consent === "granted"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-rose-200 bg-rose-50 text-rose-700"
                    }
                  >
                    WhatsApp: {c.whatsapp_consent}
                  </Badge>
                  {c.whatsapp_consent === "granted" ? (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => toggleConsent(c.clinic_id, c.patient_id, "withdrawn")}
                    >
                      <ShieldOff className="h-3.5 w-3.5" />
                      Withdraw
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => toggleConsent(c.clinic_id, c.patient_id, "granted")}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Re-enable
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Your Appointments</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {data?.appointments.map((a) => (
                <div key={a.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                  <p className="font-semibold">{formatDate(a.appointment_date)} at {a.start_time}</p>
                  <p className="text-slate-600">{a.clinic_name} — {a.doctor_name} ({a.status})</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Upcoming Follow-ups</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {data?.followups.map((f) => (
                <div key={f.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                  <p className="font-semibold">{formatDate(f.followup_date)} — {f.reason_summary}</p>
                  <p className="text-slate-600">{f.clinic_name} ({f.status})</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
