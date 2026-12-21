"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface AnalyticsResp {
  metrics: {
    totalPatients: number;
    pendingFollowups: number;
    completedFollowups: number;
    unreadMessages: number;
    pendingLabBookings: number;
    pendingMedicineOrders: number;
  };
  totalMessages: number;
  deliveredMessages: number;
  dailyTrend: Array<{ date: string; appointments: number; followups: number }>;
  followupBreakdown: Array<{ name: string; count: number }>;
}

export default function AnalyticsPage() {
  const [data, setData] = React.useState<AnalyticsResp | null>(null);

  React.useEffect(() => {
    fetch("/api/clinic/overview?days=30")
      .then((r) => r.json())
      .then(setData)
      .catch(() => {});
  }, []);

  if (!data) {
    return <div className="h-64 animate-pulse rounded-xl bg-slate-200/70" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Clinic Analytics</h1>
        <p className="text-sm text-slate-500">
          Real-time counts derived directly from your clinic database records.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Patients", value: data.metrics.totalPatients },
          { label: "Total WhatsApp Messages", value: data.totalMessages },
          { label: "Outbound Delivered / Read", value: data.deliveredMessages },
          { label: "Completed Follow-ups", value: data.metrics.completedFollowups },
        ].map((k) => (
          <Card key={k.label}>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-slate-500">{k.label}</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{k.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Appointments & Follow-up Trend</CardTitle>
            <CardDescription>7-day window centered around today.</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.dailyTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Line type="monotone" dataKey="appointments" name="Appointments" stroke="#0369a1" strokeWidth={2} />
                <Line type="monotone" dataKey="followups" name="Follow-ups" stroke="#0d9488" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Follow-up Status Distribution</CardTitle>
            <CardDescription>Track pending, reminded, responded & completed visits.</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.followupBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" name="Count" fill="#0369a1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
