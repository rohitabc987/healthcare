export default function PatientsLoading() {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-7 w-28 animate-pulse rounded-lg bg-slate-200/80" />
          <div className="h-4 w-52 animate-pulse rounded-lg bg-slate-200/60" />
        </div>
        <div className="h-9 w-20 animate-pulse rounded-full bg-slate-200/80 sm:h-10 sm:w-32" />
      </div>

      <div className="h-10 w-full max-w-sm animate-pulse rounded-lg bg-slate-200/70" />

      <div className="divide-y divide-slate-200 border-y border-slate-200">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-3 py-3.5">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center gap-2">
                <div className="h-4 w-32 animate-pulse rounded bg-slate-200/80" />
                <div className="h-3.5 w-16 animate-pulse rounded bg-slate-200/60" />
              </div>
              <div className="h-3.5 w-44 animate-pulse rounded bg-slate-100" />
            </div>
            <div className="h-4 w-4 animate-pulse rounded bg-slate-200/70" />
          </div>
        ))}
      </div>
    </div>
  );
}
