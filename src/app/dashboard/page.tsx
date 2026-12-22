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
  Clock,
  FlaskConical,
  MessageSquareWarning,
  Pill,
  RefreshCw,
  UserPlus,
  Users,
} from "lucide-react";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { APPOINTMENT_STATUS_META, PILOT_FEATURES, type AppointmentStatus } from "@/lib/constants";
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
  const [days, setDays] = React.useState(30);
  const [data, setData] = React.useState<OverviewData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [processing, setProcessing] = React.useState(false);

  const load = React.useCallback(async (range: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/clinic/overview?days=${range}`);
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
    load(days);
  }, [days, load]);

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
      load(days);
    } finally {
      setProcessing(false);
    }
  }

  const metricCards = data
    ? [
        { label: "Total Registered Patients", value: data.metrics.totalPatients, icon: Users, href: "/dashboard/patients" },
        { label: "Follow-ups Due Today", value: data.metrics.followupsDueToday, icon: Clock, href: "/dashboard/followups", accent: data.metrics.followupsDueToday > 0 },
        { label: "Upcoming Follow-ups", value: data.metrics.pendingFollowups, icon: CalendarClock, href: "/dashboard/followups" },
        { label: "Overdue Follow-ups", value: data.metrics.overdueFollowups, icon: Clock, href: "/dashboard/followups", accent: data.metrics.overdueFollowups > 0 },
        { label: "Pending Online Requests", value: data.metrics.pendingOnlineRequests, icon: MessageSquareWarning, href: "/dashboard/appointments", accent: data.metrics.pendingOnlineRequests > 0 },
        { label: "Pending Physical Requests", value: data.metrics.pendingPhysicalRequests, icon: CalendarCheck, href: "/dashboard/appointments" },
        { label: "Completed Appointments", value: data.metrics.completedAppointments, icon: CalendarCheck, href: "/dashboard/appointments" },
        { label: "Pending Doctor Callbacks", value: data.metrics.pendingCallbacks, icon: UserPlus, href: "/dashboard/appointments" },
        ...(PILOT_FEATURES.whatsappInbox
          ? [{ label: "Unread WhatsApp Messages", value: data.metrics.unreadMessages, icon: MessageSquareWarning, href: "/dashboard/inbox", accent: data.metrics.unreadMessages > 0 }]
          : []),
        ...(PILOT_FEATURES.marketplaceModules
          ? [
              { label: "Pending Lab Bookings", value: data.metrics.pendingLabBookings, icon: FlaskConical, href: "/dashboard/labs" },
              { label: "Pending Medicine Orders", value: data.metrics.pendingMedicineOrders, icon: Pill, href: "/dashboard/medicines" },
            ]
          : []),
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Clinic Overview
            </h1>
            {data?.appMode === "demo" && <DemoBadge />}
          </div>
          <p className="text-sm text-slate-500">
            Live database metrics for your clinic operations and patient follow-ups.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            className="h-9 w-36"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            aria-label="Date range filter"
          >
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </Select>
          <Button
            variant="secondary"
            size="sm"
            disabled={processing}
            onClick={processReminders}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${processing ? "animate-spin" : ""}`} />
            Run Due Reminders{data?.metrics.dueReminders ? ` (${data.metrics.dueReminders})` : ""}
          </Button>
        </div>
      </div>

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-200/70" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {metricCards.map((m) => (
              <Link key={m.label} href={m.href}>
                <Card
                  className={`transition hover:border-sky-300 ${
                    m.accent ? "border-sky-300 bg-sky-50/40" : ""
                  }`}
                >
                  <CardContent className="flex items-center justify-between p-5">
                    <div>
                      <p className="text-xs font-medium text-slate-500">{m.label}</p>
                      <p className="mt-1.5 text-2xl font-bold text-slate-900">
                        {m.value}
                      </p>
                    </div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-sky-700">
                      <m.icon className="h-5 w-5" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>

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
