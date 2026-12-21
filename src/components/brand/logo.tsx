import Link from "next/link";
import { APP_BRAND } from "@/lib/constants";

export function BrandLogo({
  href = "/",
  compact = false,
}: {
  href?: string;
  compact?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-label={`${APP_BRAND.name} home`}
      className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
    >
      <span
        aria-hidden="true"
        className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-[0_4px_12px_-2px_rgba(37,99,235,0.45)]"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 5V19M5 12H19"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <circle cx="18.5" cy="5.5" r="2.5" fill="#86efac" />
        </svg>
      </span>
      {!compact && (
        <span className="text-[21px] font-extrabold tracking-tight text-slate-950">
          {APP_BRAND.name}
        </span>
      )}
    </Link>
  );
}
