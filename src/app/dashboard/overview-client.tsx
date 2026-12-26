"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  RefreshCw,
  Users,
} from "lucide-react";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import type { ClinicOverviewPayload } from "@/lib/cache/clinic-overview-loader";
import { APPOINTMENT_STATUS_META } from "@/lib/constants";
import { formatTime } from "@/lib/utils";
import { OverviewChartsSkeleton } from "./overview-charts";

// Load heavy Recharts bundle client-side only so KPI cards & schedule appear immediately!
const OverviewCharts = dynamic(() => import("./overview-charts"), {
  ssr: false,
  loading: () => <OverviewChartsSkeleton />,
});

export function OverviewClient({
  initialData,
}: {
  initialData: ClinicOverviewPayload;
}) {
  const { showToast } = useToast();
  const [data, setData] = React.useState<ClinicOverviewPayload>(initialData);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [scheduleLimit, setScheduleLimit] = React.useState(10);
  const [processing, setProcessing] = React.useState(false);

  const load = React.useCallback(
    async (limit = 10) => {
      if (limit > 10) setLoadingMore(true);
      try {
        const res = await fetch(
          `/api/clinic/overview?days=30&scheduleLimit=${limit}`
        );
        const json = await res.json();
        if (!res.ok) {
          showToast(json.error || "Failed to refresh dashboard.", "error");
          return;
        }
        setData(json);
        setScheduleLimit(limit);
      } finally {
        setLoadingMore(false);
      }
    },
    [showToast]
  );

  async function processReminders() {
    setProcessing(true);
    try {
      const res = await fetch("/api/followups/process-reminders", {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not process reminders.", "error");
        return;
      }
      showToast(
        `Reminders processed: ${json.sentCount} sent, ${json.skippedNoConsent} skipped (no consent).`,
        "success"
      );
      load(scheduleLimit);
    } finally {
      setProcessing(false);
    }
  }

  const metricCards = [
    {
      label: "Patients",
      value: data.metrics.totalPatients,
      sub: "Registered",
      icon: Users,
      href: "/dashboard/patients",
    },
    {
      label: "Appointments",
      value: data.metrics.completedAppointments,
      sub: "Completed",
      icon: CalendarCheck,
      href: "/dashboard/appointments",
    },
    {
      label: "Today",
      value: data.metrics.followupsDueToday,
      sub: "Follow-ups due",
      icon: Clock,
      href: "/dashboard/followups",
      accent: data.metrics.followupsDueToday > 0,
    },
    {
      label: "Upcoming",
      value: data.metrics.pendingFollowups,
      sub: "Follow-ups",
      icon: CalendarClock,
      href: "/dashboard/followups",
    },
    {
      label: "Overdue",
      value: data.metrics.overdueFollowups,
      sub: "Follow-ups",
      icon: Clock,
      href: "/dashboard/followups",
      accent: data.metrics.overdueFollowups > 0,
    },
    {
      label: "Completed",
      value: data.metrics.completedFollowups,
      sub: "Follow-ups",
      icon: CheckCircle2,
      href: "/dashboard/followups",
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Clinic Overview
            </h1>
            {data.appMode === "demo" && <DemoBadge />}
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
          className="hidden sm:inline-flex"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${processing ? "animate-spin" : ""}`} />
          {processing ? "Sending..." : "Send Reminders"}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {metricCards.map((m) => (
          <Link key={m.label} href={m.href} className="min-w-0">
            <Card
              className={`h-full transition hover:border-sky-300 ${
                m.accent ? "border-sky-300 bg-sky-50/40" : ""
              }`}
            >
              <CardContent className="p-3.5 sm:p-5">
                <div className="flex items-center justify-between gap-1.5">
                  <p className="whitespace-nowrap text-xs font-medium text-slate-600 sm:text-sm">
                    {m.label}
                  </p>
                  <m.icon
                    className="h-4 w-4 shrink-0 text-sky-600"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  {m.value}
                </p>
                <p className="mt-0.5 whitespace-nowrap text-xs text-slate-500">
                  {m.sub}
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Mobile reminders row below cards */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:hidden">
        <span className="text-sm font-semibold text-slate-800">Reminders</span>
        <Button
          variant="secondary"
          size="sm"
          disabled={processing}
          onClick={processReminders}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${processing ? "animate-spin" : ""}`} />
          {processing ? "Sending..." : "Send Reminders"}
        </Button>
      </div>

      {(data.metrics.pendingPhysicalRequests > 0 ||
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
                {data.metrics.pendingCallbacks === 1
                  ? "contact request"
                  : "contact requests"}
              </Badge>
            </Link>
          )}
        </div>
      )}

      {/* Lazy-loaded client-side charts */}
      <OverviewCharts
        dailyTrend={data.dailyTrend}
        followupBreakdown={data.followupBreakdown}
      />

      {/* Today's Schedule */}
      <section className="min-w-0 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
              Today&apos;s Schedule
            </h2>
            <p className="text-xs text-slate-500">
              Today&apos;s booked appointments.
            </p>
          </div>
          <Link href="/dashboard/appointments" className="shrink-0">
            <Button variant="outline" size="sm">
              <CalendarDays className="h-3.5 w-3.5" />
              Manage
            </Button>
          </Link>
        </div>

        {data.todaySchedule.length === 0 ? (
          <p className="border-y border-slate-200 py-8 text-center text-sm text-slate-500">
            No appointments scheduled for today yet.
          </p>
        ) : (
          <>
            {/* Mobile flat list (no outer card/background to save horizontal space) */}
            <div className="divide-y divide-slate-200 border-y border-slate-200 md:hidden">
              {data.todaySchedule.map((a) => (
                <Link
                  key={a.id}
                  href="/dashboard/appointments"
                  className="flex items-center justify-between gap-3 py-3 transition active:bg-slate-100"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="truncate text-sm font-semibold text-slate-900">
                        {a.patient_name}
                      </span>
                      <Badge className={APPOINTMENT_STATUS_META[a.status].badge}>
                        {APPOINTMENT_STATUS_META[a.status].label}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">
                        {formatTime(a.start_time)}
                      </span>
                      <span>·</span>
                      <span className="truncate">{a.doctor_name}</span>
                      <span>·</span>
                      <span className="capitalize">
                        {a.appointment_type.replace("_", " ")}
                      </span>
                    </div>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-slate-400"
                    aria-hidden="true"
                  />
                </Link>
              ))}
            </div>

            {/* Desktop flat table (no outer card/background) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-4">Time</th>
                    <th className="px-3 py-2.5">Patient</th>
                    <th className="px-3 py-2.5">Doctor</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="py-2.5 pl-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data.todaySchedule.map((a) => (
                    <tr key={a.id} className="transition hover:bg-slate-100/70">
                      <td className="py-3 pr-4 font-medium text-slate-900">
                        {formatTime(a.start_time)}
                      </td>
                      <td className="px-3 py-3 font-medium text-slate-900">
                        {a.patient_name}
                      </td>
                      <td className="px-3 py-3 text-slate-600">
                        {a.doctor_name}
                      </td>
                      <td className="px-3 py-3 capitalize text-slate-600">
                        {a.appointment_type.replace("_", " ")}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <Badge
                          className={APPOINTMENT_STATUS_META[a.status].badge}
                        >
                          {APPOINTMENT_STATUS_META[a.status].label}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {data.todayScheduleHasMore && (
              <div className="pt-2 text-center">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={loadingMore}
                  onClick={() => load(scheduleLimit + 10)}
                >
                  {loadingMore ? "Loading..." : "Show more"}
                </Button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
