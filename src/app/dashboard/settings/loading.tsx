export default function SettingsLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="h-7 w-48 animate-pulse rounded-lg bg-slate-200/80" />
        <div className="h-4 w-64 animate-pulse rounded-lg bg-slate-200/60" />
      </div>

      <div className="mx-auto flex max-w-md flex-col items-center py-6 lg:max-w-xl lg:py-10">
        <div className="h-64 w-64 animate-pulse rounded-2xl bg-slate-200/80 lg:h-80 lg:w-80 lg:rounded-3xl" />
        <div className="mt-5 h-5 w-36 animate-pulse rounded bg-slate-200/80" />
        <div className="mt-2 h-4 w-64 animate-pulse rounded bg-slate-100" />
        <div className="mt-5 flex gap-2.5">
          <div className="h-9 w-32 animate-pulse rounded-full bg-slate-200/80" />
          <div className="h-9 w-28 animate-pulse rounded-full bg-slate-200/60" />
        </div>
      </div>
    </div>
  );
}
