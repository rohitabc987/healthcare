import Link from "next/link";
import { APP_BRAND } from "@/lib/constants";

export function BrandLogo({
  href = "/",
  compact = false,
  size = "default",
}: {
  href?: string;
  compact?: boolean;
  size?: "default" | "lg";
}) {
  return (
    <Link
      href={href}
      aria-label={`${APP_BRAND.name} home`}
      className="inline-flex items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
    >
      {compact ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/logo-icon.png"
          alt={APP_BRAND.name}
          width={36}
          height={36}
          className="h-9 w-9 object-contain"
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/logo.png"
          alt={APP_BRAND.name}
          width={size === "lg" ? 168 : 138}
          height={size === "lg" ? 44 : 36}
          className={
            size === "lg"
              ? "h-11 w-auto object-contain"
              : "h-8 w-auto object-contain sm:h-9"
          }
        />
      )}
    </Link>
  );
}
