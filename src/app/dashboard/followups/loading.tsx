export default function FollowupsLoading() {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-7 w-32 animate-pulse rounded-lg bg-slate-200/80" />
          <div className="h-4 w-56 animate-pulse rounded-lg bg-slate-200/60" />
        </div>
        <div className="h-9 w-20 animate-pulse rounded-full bg-slate-200/80 sm:h-10 sm:w-36" />
      </div>

      <div className="flex items-center justify-between gap-2.5">
        <div className="h-9 w-44 animate-pulse rounded-lg bg-slate-200/70" />
        <div className="h-9 w-24 animate-pulse rounded-full bg-slate-200/80" />
      </div>

      <div className="divide-y divide-slate-200 border-y border-slate-200">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-2 py-3.5">
            <div className="flex items-center gap-2">
              <div className="h-4 w-32 animate-pulse rounded bg-slate-200/80" />
              <div className="h-5 w-20 animate-pulse rounded-full bg-slate-200/60" />
            </div>
            <div className="h-3.5 w-48 animate-pulse rounded bg-slate-100" />
            <div className="h-3.5 w-64 max-w-full animate-pulse rounded bg-slate-100" />
            <div className="h-9 w-full animate-pulse rounded-lg bg-slate-200/60 md:w-40" />
          </div>
        ))}
      </div>
    </div>
  );
}
