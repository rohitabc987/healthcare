import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { APP_BRAND } from "@/lib/constants";

export const metadata: Metadata = {
  title: "How It Works",
  description: `See how ${APP_BRAND.name} connects patients to your clinic via QR code and automates appointment confirmations and follow-up reminders on WhatsApp.`,
  alternates: { canonical: "/how-it-works" },
};

const WORKFLOW = [
  {
    step: "1",
    title: "Your clinic signs up & prints a QR code",
    desc: `Register your clinic on ${APP_BRAND.name} using your mobile number. Download your unique QR standee and place it at reception.`,
  },
  {
    step: "2",
    title: "Patient scans the QR code after their visit",
    desc: "They simply point their phone camera at the QR code. WhatsApp opens with a ready-made message for your clinic.",
  },
  {
    step: "3",
    title: "Patient confirms connecting with your clinic",
    desc: "We ask the patient to confirm before saving their permission. One clinic’s patients are never mixed with another clinic’s.",
  },
  {
    step: "4",
    title: "Reception replies & books appointments",
    desc: "Messages appear live inside your shared clinic inbox. Staff can reply and book time slots with automatic overlap checks.",
  },
  {
    step: "5",
    title: "Polite follow-up reminders go out on time",
    desc: "When the doctor sets a follow-up date, the platform schedules a gentle WhatsApp reminder — skipped automatically if the patient replied STOP.",
  },
  {
    step: "6",
    title: "Optional lab tests & prescription orders",
    desc: "When needed, clinics help patients request home blood tests or prescription-verified medicine orders from approved local partners.",
  },
];

export default function HowItWorksPage() {
  return (
    <div>
      <section className="hero-ambient border-b border-slate-100 py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <span className="inline-flex rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-700">
            How It Works
          </span>
          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
            From walk-in to follow-up in{" "}
            <span className="text-blue-600">6 simple steps.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 sm:text-lg">
            No complex software training. Everything works around WhatsApp — the app your patients already trust.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <ol className="space-y-4">
          {WORKFLOW.map((item) => (
            <li
              key={item.step}
              className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)]"
            >
              <span
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white"
              >
                {item.step}
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-950">{item.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link href="/contact#book-demo">
            <Button size="lg">
              Book a demo
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
          <Link href="/login">
            <Button variant="outline" size="lg">
              Clinic Login
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
