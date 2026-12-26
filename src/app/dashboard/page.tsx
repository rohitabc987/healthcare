import * as React from "react";
import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/auth/session";
import { loadClinicOverview } from "@/lib/cache/clinic-overview-loader";
import { OverviewClient } from "./overview-client";

export const dynamic = "force-dynamic";

function OverviewSkeleton() {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="h-7 w-44 animate-pulse rounded-lg bg-slate-200/80" />
        <div className="h-4 w-64 animate-pulse rounded-lg bg-slate-200/60" />
      </div>

      {/* 6 KPI card skeletons */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-[104px] animate-pulse rounded-2xl border border-slate-200/80 bg-white p-3.5 sm:h-[116px]"
          >
            <div className="h-3.5 w-16 rounded bg-slate-200/80" />
            <div className="mt-3 h-7 w-10 rounded bg-slate-200/80" />
            <div className="mt-2 h-3 w-20 rounded bg-slate-100" />
          </div>
        ))}
      </div>

      {/* Mobile reminders row skeleton */}
      <div className="h-14 animate-pulse rounded-2xl border border-slate-200/80 bg-white sm:hidden" />

      {/* Chart card skeletons */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="h-[340px] animate-pulse rounded-2xl border border-slate-200/80 bg-white lg:col-span-7" />
        <div className="h-[340px] animate-pulse rounded-2xl border border-slate-200/80 bg-white lg:col-span-5" />
      </div>

      {/* Bottom schedule card skeleton */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="space-y-1.5">
            <div className="h-5 w-36 animate-pulse rounded bg-slate-200/80" />
            <div className="h-3.5 w-44 animate-pulse rounded bg-slate-200/60" />
          </div>
          <div className="h-8 w-20 animate-pulse rounded-lg bg-slate-200/80" />
        </div>
        <div className="divide-y divide-slate-200 border-y border-slate-200">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-2 py-3">
              <div className="h-4 w-36 animate-pulse rounded bg-slate-200/80" />
              <div className="h-3.5 w-48 animate-pulse rounded bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

async function OverviewContent({ clinicId }: { clinicId: string }) {
  const initialData = await loadClinicOverview(clinicId, 10, 30);
  if (!initialData) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Clinic workspace not found. Please contact support.
      </div>
    );
  }

  return <OverviewClient initialData={initialData} />;
}

export default async function ClinicOverviewPage() {
  const session = await getSessionFromCookies();
  if (!session) redirect("/login");
  if (session.role === "patient") redirect("/patient-portal");
  if (!session.clinicId) redirect("/admin");

  return (
    <React.Suspense fallback={<OverviewSkeleton />}>
      <OverviewContent clinicId={session.clinicId} />
    </React.Suspense>
  );
}
