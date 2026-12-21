import Link from "next/link";
import { Activity } from "lucide-react";
import { APP_BRAND } from "@/lib/constants";

export function BrandLogo({
  href = "/",
  compact = false,
}: {
  href?: string;
  compact?: boolean;
}) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 focus:outline-none">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-700 text-white shadow-sm">
        <Activity className="h-5 w-5" />
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-lg font-bold tracking-tight text-slate-900">
            {APP_BRAND.name}
          </span>
          <span className="text-[10px] font-medium uppercase tracking-wider text-teal-700">
            Clinic Care Platform
          </span>
        </span>
      )}
    </Link>
  );
}
