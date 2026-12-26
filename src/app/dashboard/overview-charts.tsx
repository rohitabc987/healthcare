"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function OverviewChartsSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="h-[340px] animate-pulse rounded-2xl border border-slate-200 bg-white lg:col-span-7" />
      <div className="h-[340px] animate-pulse rounded-2xl border border-slate-200 bg-white lg:col-span-5" />
    </div>
  );
}

export default function OverviewCharts({
  dailyTrend,
  followupBreakdown,
}: {
  dailyTrend: Array<{ date: string; appointments: number; followups: number }>;
  followupBreakdown: Array<{ name: string; count: number }>;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Card className="min-w-0 overflow-hidden lg:col-span-7">
        <CardHeader className="p-4 sm:p-6">
          <CardTitle>Weekly Activity</CardTitle>
          <CardDescription>Appointments and follow-ups overview.</CardDescription>
        </CardHeader>
        <CardContent className="h-64 min-w-0 overflow-hidden px-2 pb-4 sm:px-6">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailyTrend} margin={{ left: -16, right: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 12 }}
                tickFormatter={(v: string) => {
                  const day = v.split("-").pop();
                  return day ? String(Number(day)) : v;
                }}
              />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip
                labelFormatter={(v) => {
                  const raw = String(v ?? "");
                  const [m, d] = raw.split("-").map(Number);
                  if (!m || !d) return raw;
                  return `${d} ${MONTHS[m - 1] ?? m}`;
                }}
              />
              <Bar
                dataKey="appointments"
                name="Appointments"
                fill="#0369a1"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="followups"
                name="Follow-ups"
                fill="#0d9488"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="min-w-0 overflow-hidden lg:col-span-5">
        <CardHeader className="p-4 sm:p-6">
          <CardTitle>Follow-up Status</CardTitle>
          <CardDescription>Distribution by stage.</CardDescription>
        </CardHeader>
        <CardContent className="h-64 min-w-0 overflow-hidden px-2 pb-4 sm:px-6">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={followupBreakdown}
              layout="vertical"
              margin={{ left: 0, right: 12 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
              <YAxis dataKey="name" type="category" width={88} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar
                dataKey="count"
                name="Follow-ups"
                fill="#0d9488"
                radius={[0, 4, 4, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
