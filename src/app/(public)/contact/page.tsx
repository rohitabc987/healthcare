import { ContactForm } from "@/components/public/contact-form";
import { APP_BRAND } from "@/lib/constants";

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
            Contact Us
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            Speak with our clinic onboarding team
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-600">
            Whether you run a single-doctor clinic in {APP_BRAND.primaryCities[0]} or a multi-doctor polyclinic in {APP_BRAND.primaryCities[1]}, we can help you set up WhatsApp QR onboarding and follow-up workflows.
          </p>
          <div className="mt-8 space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-700">
            <p><strong>Support:</strong> {APP_BRAND.supportEmail}</p>
            <p><strong>Grievance Officer:</strong> {APP_BRAND.grievanceEmail}</p>
            <p><strong>Phone:</strong> {APP_BRAND.supportPhone}</p>
            <p><strong>Address:</strong> {APP_BRAND.officeAddress}</p>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm lg:col-span-7">
          <ContactForm />
        </div>
      </div>
    </div>
  );
}
