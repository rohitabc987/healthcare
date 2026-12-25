"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Clock,
  RefreshCw,
  Users,
} from "lucide-react";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { APPOINTMENT_STATUS_META, type AppointmentStatus } from "@/lib/constants";
import { formatTime } from "@/lib/utils";

interface OverviewData {
  appMode: string;
  whatsappMode: string;
  rangeDays: number;
  metrics: {
    totalPatients: number;
    newPatients: number;
    todaysAppointments: number;
    upcomingAppointments: number;
    followupsDueToday: number;
    pendingFollowups: number;
    overdueFollowups: number;
    completedFollowups: number;
    pendingOnlineRequests: number;
    pendingPhysicalRequests: number;
    completedAppointments: number;
    pendingCallbacks: number;
    unreadMessages: number;
    pendingLabBookings: number;
    pendingMedicineOrders: number;
    dueReminders: number;
  };
  dailyTrend: Array<{ date: string; appointments: number; followups: number }>;
  followupBreakdown: Array<{ name: string; count: number }>;
  todaySchedule: Array<{
    id: string;
    patient_name: string;
    doctor_name: string;
    start_time: string;
    appointment_type: string;
    status: AppointmentStatus;
  }>;
}

export default function ClinicOverviewPage() {
  const { showToast } = useToast();
  const [data, setData] = React.useState<OverviewData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [processing, setProcessing] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/clinic/overview?days=30");
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Failed to load dashboard.", "error");
        return;
      }
      setData(json);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  React.useEffect(() => {
    load();
  }, [load]);

  async function processReminders() {
    setProcessing(true);
    try {
      const res = await fetch("/api/followups/process-reminders", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not process reminders.", "error");
        return;
      }
      showToast(
        `Reminders processed: ${json.sentCount} sent, ${json.skippedNoConsent} skipped (no consent).`,
        "success"
      );
      load();
    } finally {
      setProcessing(false);
    }
  }

  const metricCards = data
    ? [
        {
          label: "Total Patients",
          value: data.metrics.totalPatients,
          sub: "Registered",
          icon: Users,
          href: "/dashboard/patients",
        },
        {
          label: "Follow-ups Today",
          value: data.metrics.followupsDueToday,
          sub: "Due today",
          icon: Clock,
          href: "/dashboard/followups",
          accent: data.metrics.followupsDueToday > 0,
        },
        {
          label: "Upcoming Follow-ups",
          value: data.metrics.pendingFollowups,
          sub: "Scheduled",
          icon: CalendarClock,
          href: "/dashboard/followups",
        },
        {
          label: "Overdue Follow-ups",
          value: data.metrics.overdueFollowups,
          sub: "Needs action",
          icon: Clock,
          href: "/dashboard/followups",
          accent: data.metrics.overdueFollowups > 0,
        },
        {
          label: "Follow-ups Done",
          value: data.metrics.completedFollowups,
          sub: "Completed",
          icon: CheckCircle2,
          href: "/dashboard/followups",
        },
        {
          label: "Appointments Done",
          value: data.metrics.completedAppointments,
          sub: `${data.metrics.todaysAppointments} today`,
          icon: CalendarCheck,
          href: "/dashboard/appointments",
        },
      ]
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Clinic Overview
            </h1>
            {data?.appMode === "demo" && <DemoBadge />}
          </div>
          <p className="text-xs text-slate-500 sm:text-sm">
            Patients, follow-ups, and appointments at a glance.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          disabled={processing}
          onClick={processReminders}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${processing ? "animate-spin" : ""}`} />
          Run Due Reminders
        </Button>
      </div>

      {loading && !data ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {metricCards.map((m) => (
              <Link key={m.label} href={m.href}>
                <Card
                  className={`h-full transition hover:border-sky-300 ${
                    m.accent ? "border-sky-300 bg-sky-50/40" : ""
                  }`}
                >
                  <CardContent className="p-3 sm:p-4">
                    <div className="flex items-center justify-between gap-1.5">
                      <p className="text-[11px] font-medium text-slate-500">
                        {m.label}
                      </p>
                      <m.icon className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                    </div>
                    <p className="mt-1 text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                      {m.value}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-400">{m.sub}</p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>

          {data &&
            (data.metrics.pendingPhysicalRequests > 0 ||
              data.metrics.pendingCallbacks > 0) && (
              <div className="flex flex-wrap gap-2">
                {data.metrics.pendingPhysicalRequests > 0 && (
                  <Link href="/dashboard/appointments">
                    <Badge className="border-amber-200 bg-amber-50 px-3 py-1 text-xs text-amber-800 hover:bg-amber-100">
                      {data.metrics.pendingPhysicalRequests} pending appointment{" "}
                      {data.metrics.pendingPhysicalRequests === 1 ? "request" : "requests"}
                    </Badge>
                  </Link>
                )}
                {data.metrics.pendingCallbacks > 0 && (
                  <Link href="/dashboard/appointments">
                    <Badge className="border-blue-200 bg-blue-50 px-3 py-1 text-xs text-blue-800 hover:bg-blue-100">
                      {data.metrics.pendingCallbacks} pending{" "}
                      {data.metrics.pendingCallbacks === 1 ? "callback" : "callbacks"}
                    </Badge>
                  </Link>
                )}
              </div>
            )}

          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>7-Day Clinic Activity</CardTitle>
                <CardDescription>
                  Scheduled appointments vs follow-up dates across the past/next 3 days.
                </CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.dailyTrend || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="appointments" name="Appointments" fill="#0369a1" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="followups" name="Follow-ups" fill="#0d9488" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Follow-up Pipeline</CardTitle>
                <CardDescription>Status breakdown from database records.</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.followupBreakdown || []} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                    <YAxis dataKey="name" type="category" width={92} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Follow-ups" fill="#0d9488" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Today&apos;s Schedule</CardTitle>
                <CardDescription>Quick view of today&apos;s booked consultations.</CardDescription>
              </div>
              <Link href="/dashboard/appointments">
                <Button variant="outline" size="sm">Manage Schedule</Button>
              </Link>
            </CardHeader>
            <CardContent className="p-0">
              {data?.todaySchedule.length === 0 ? (
                <p className="p-6 text-sm text-slate-500">
                  No appointments scheduled for today yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-100 bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Time</th>
                        <th className="px-5 py-3">Patient</th>
                        <th className="px-5 py-3">Doctor</th>
                        <th className="px-5 py-3">Type</th>
                        <th className="px-5 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data?.todaySchedule.map((a) => (
                        <tr key={a.id} className="hover:bg-slate-50">
                          <td className="px-5 py-3 font-medium">{formatTime(a.start_time)}</td>
                          <td className="px-5 py-3">{a.patient_name}</td>
                          <td className="px-5 py-3 text-slate-600">{a.doctor_name}</td>
                          <td className="px-5 py-3 capitalize text-slate-600">
                            {a.appointment_type.replace("_", " ")}
                          </td>
                          <td className="px-5 py-3">
                            <Badge className={APPOINTMENT_STATUS_META[a.status].badge}>
                              {APPOINTMENT_STATUS_META[a.status].label}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
