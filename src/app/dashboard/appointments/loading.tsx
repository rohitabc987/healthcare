export default function AppointmentsLoading() {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-7 w-40 animate-pulse rounded-lg bg-slate-200/80" />
          <div className="h-4 w-52 animate-pulse rounded-lg bg-slate-200/60" />
        </div>
        <div className="h-9 w-20 animate-pulse rounded-full bg-slate-200/80 sm:h-10 sm:w-36" />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:flex sm:w-auto">
        <div className="h-9 w-full animate-pulse rounded-lg bg-slate-200/70 sm:w-36" />
        <div className="h-9 w-full animate-pulse rounded-lg bg-slate-200/70 sm:w-36" />
      </div>

      <div className="divide-y divide-slate-200 border-y border-slate-200">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-2.5 py-3.5">
            <div className="flex items-center gap-2">
              <div className="h-4 w-32 animate-pulse rounded bg-slate-200/80" />
              <div className="h-5 w-20 animate-pulse rounded-full bg-slate-200/60" />
            </div>
            <div className="h-3.5 w-48 animate-pulse rounded bg-slate-100" />
            <div className="h-8 w-full animate-pulse rounded-lg bg-slate-200/60 md:w-36" />
          </div>
        ))}
      </div>
    </div>
  );
}
