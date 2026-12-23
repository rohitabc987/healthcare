import type { Metadata } from "next";
import { APP_BRAND } from "@/lib/constants";

export const metadata: Metadata = {
  title: "About Us",
  description: `Learn how ${APP_BRAND.name} helps independent clinics across India manage appointments, follow-ups, and patient communication on WhatsApp.`,
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">About Us</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
        Built for independent clinics across India&apos;s growing cities
      </h1>
      <div className="mt-6 space-y-4 text-base leading-relaxed text-slate-600">
        <p>
          {APP_BRAND.name} partners with independent doctors, specialty clinics, and polyclinics across India to modernize post-consultation care and patient communication.
        </p>
        <p>
          Most local healthcare happens outside large hospital chains — inside neighborhood clinics where patients know their doctor by name. Yet reception desks still juggle paper registers, missed follow-ups, and fragmented phone enquiries.
        </p>
        <p>
          Our mission is simple: {APP_BRAND.positioning}
        </p>
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
          <h2 className="font-semibold text-slate-900">Operating Principles</h2>
          <ul className="mt-3 space-y-2">
            <li>• Strict multi-tenant isolation — one clinic never sees another clinic&apos;s data.</li>
            <li>• Official APIs only — Meta WhatsApp Business Cloud API for reliable, compliant messaging.</li>
            <li>• Respect for patient consent and easy opt-out at every step.</li>
            <li>• No clinical overreach — doctors retain full responsibility for diagnosis and care decisions.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
