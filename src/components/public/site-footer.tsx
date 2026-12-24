import Link from "next/link";
import { BrandLogo } from "@/components/brand/logo";
import { APP_BRAND, LEGAL_LINKS, PUBLIC_NAV_LINKS } from "@/lib/constants";

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50/70">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <BrandLogo size="lg" />
            <p className="mt-2 text-xs font-semibold tracking-wide text-blue-700">
              Stay Connected. Stay Healthy.
            </p>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600">
              Helping clinics and healthcare teams across India manage patient communication, appointments, and follow-ups on WhatsApp.
            </p>
            <div className="mt-4 space-y-1 text-xs text-slate-600">
              <p>
                Support:{" "}
                <a
                  href={`mailto:${APP_BRAND.supportEmail}`}
                  className="font-medium text-slate-800 underline-offset-2 hover:underline"
                >
                  {APP_BRAND.supportEmail}
                </a>
              </p>
              <p>Phone: {APP_BRAND.supportPhone}</p>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Explore
            </h2>
            <ul className="mt-3.5 space-y-2.5 text-sm text-slate-600">
              {PUBLIC_NAV_LINKS.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="rounded transition-colors hover:text-blue-700"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Privacy & Legal
            </h2>
            <ul className="mt-3.5 space-y-2.5 text-sm text-slate-600">
              {LEGAL_LINKS.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="rounded transition-colors hover:text-blue-700"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-slate-200 pt-6 text-xs text-slate-600 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {APP_BRAND.legalEntityName}. All rights reserved.
          </p>
          <p>
            Built for scheduling and patient communication. Medical advice always stays with registered doctors.
          </p>
        </div>
      </div>
    </footer>
  );
}
