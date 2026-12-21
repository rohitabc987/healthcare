import Link from "next/link";
import { BrandLogo } from "@/components/brand/logo";
import { APP_BRAND, LEGAL_LINKS, PUBLIC_NAV_LINKS } from "@/lib/constants";

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <BrandLogo />
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-600">
              {APP_BRAND.positioning} Starting with independent clinics across{" "}
              {APP_BRAND.primaryCities.join(" and ")}.
            </p>
            <p className="mt-3 text-xs text-slate-500">
              Support: {APP_BRAND.supportEmail} · Grievance: {APP_BRAND.grievanceEmail}
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Platform
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              {PUBLIC_NAV_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-sky-700">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Legal & Privacy
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              {LEGAL_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-sky-700">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {APP_BRAND.legalEntityName}. All rights reserved.
          </p>
          <p>
            Administrative coordination platform — clinical decisions always remain with registered medical practitioners.
          </p>
        </div>
      </div>
    </footer>
  );
}
