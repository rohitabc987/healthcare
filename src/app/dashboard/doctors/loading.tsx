export default function DoctorsLoading() {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-7 w-28 animate-pulse rounded-lg bg-slate-200/80" />
          <div className="h-4 w-48 animate-pulse rounded-lg bg-slate-200/60" />
        </div>
        <div className="h-9 w-28 animate-pulse rounded-full bg-slate-200/80" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-2xl border border-slate-200/80 bg-white" />
        ))}
      </div>
    </div>
  );
}
