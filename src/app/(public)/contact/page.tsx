import type { Metadata } from "next";
import { Calendar, Mail, MapPin, MessageCircle } from "lucide-react";
import { DemoBookingCard } from "@/components/public/demo-booking-card";
import { Reveal } from "@/components/ui/reveal";
import { APP_BRAND } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Contact & Book a Demo",
  description: `Book a guided demo of ${APP_BRAND.name} for your clinic or hospital. See WhatsApp follow-up reminders and appointment scheduling in action.`,
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <div>
      {/* ─── AIRY HEADER ───────────────────────────────────────────────────── */}
      <section className="hero-ambient pb-12 pt-14 sm:pt-18">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white px-3.5 py-1.5 shadow-[0_2px_8px_-3px_rgba(15,23,42,0.08)]">
            <MessageCircle className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
            <span className="text-xs font-semibold text-slate-800">Contact</span>
          </div>

          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
            Contact us to discuss your needs and ideas
          </h1>
          <p className="mt-4 max-w-2xl text-base text-slate-600 sm:text-lg">
            Tell us about your clinic or hospital and we&apos;ll show you {APP_BRAND.name} running on your own workflow.
          </p>
        </div>
      </section>

      {/* ─── 2×2 CONTACT INFO GRID ─────────────────────────────────────────── */}
      <section className="mx-auto max-w-5xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2">
          <Reveal delayMs={0}>
            <a
              href="#book-demo"
              className="block h-full rounded-3xl border border-blue-100/90 bg-[#f4f7ff] p-8 transition-all hover:border-blue-200 hover:bg-[#edf3ff]"
            >
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.5)]">
                <Calendar className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="mt-6 text-lg font-bold text-slate-950">Book a demo slot</h2>
              <p className="mt-2 text-sm text-slate-600">
                Pick a time that suits your clinic using the form below.
              </p>
            </a>
          </Reveal>

          <Reveal delayMs={80}>
            <div className="h-full rounded-3xl border border-blue-100/90 bg-[#f4f7ff] p-8">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.5)]">
                <MapPin className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="mt-6 text-lg font-bold text-slate-950">Office</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {APP_BRAND.officeAddress}
              </p>
            </div>
          </Reveal>

          <Reveal delayMs={160}>
            <div className="h-full rounded-3xl border border-blue-100/90 bg-[#f4f7ff] p-8">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.5)]">
                <MessageCircle className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="mt-6 text-lg font-bold text-slate-950">Call or WhatsApp</h2>
              <p className="mt-2 text-sm text-slate-600">
                WhatsApp:{" "}
                <a
                  href={`https://wa.me/${APP_BRAND.whatsappBusinessNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-slate-800 hover:text-blue-700 hover:underline"
                >
                  {APP_BRAND.supportPhone}
                </a>
              </p>
              <p className="mt-2 text-sm text-slate-600">
                Technical support:{" "}
                <a
                  href={`tel:${APP_BRAND.supportPhone.replace(/\s+/g, "")}`}
                  className="font-medium text-slate-800 hover:text-blue-700 hover:underline"
                >
                  {APP_BRAND.supportPhone}
                </a>
              </p>
            </div>
          </Reveal>

          <Reveal delayMs={240}>
            <div className="h-full rounded-3xl border border-blue-100/90 bg-[#f4f7ff] p-8">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.5)]">
                <Mail className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="mt-6 text-lg font-bold text-slate-950">Email</h2>
              <p className="mt-2 text-sm text-slate-600">
                For technical support, email us at{" "}
                <a
                  href={`mailto:${APP_BRAND.supportEmail}`}
                  className="font-medium text-slate-800 hover:text-blue-700 hover:underline"
                >
                  {APP_BRAND.supportEmail}
                </a>
                .
              </p>
              <p className="mt-2 text-sm text-slate-600">
                To request a demo, fill out the form below.
              </p>
            </div>
          </Reveal>
        </div>

        {/* ─── BLUE GRADIENT DEMO CTA CARD ─────────────────────────────────── */}
        <Reveal delayMs={120} className="mt-14">
          <DemoBookingCard />
        </Reveal>
      </section>
    </div>
  );
}
