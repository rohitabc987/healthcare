export default function DashboardLoading() {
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
        <div className="h-32 animate-pulse rounded-2xl border border-slate-200/80 bg-white" />
      </div>
    </div>
  );
}
