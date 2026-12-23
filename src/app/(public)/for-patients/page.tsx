import type { Metadata } from "next";
import Link from "next/link";
import {
  Bell,
  CheckCircle2,
  Lock,
  MessageCircle,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { APP_BRAND } from "@/lib/constants";

export const metadata: Metadata = {
  title: "For Patients — No App Download Needed",
  description: `Stay connected with your doctor directly on WhatsApp with ${APP_BRAND.name}. Receive appointment confirmations and timely follow-up reminders with easy opt-out.`,
  alternates: { canonical: "/for-patients" },
};

const ITEMS = [
  {
    icon: Smartphone,
    title: "No App to Download",
    desc: "Just scan your clinic’s QR code and message them directly on WhatsApp.",
  },
  {
    icon: MessageCircle,
    title: "Quick Replies from Clinic",
    desc: "Ask about clinic timings, doctor availability, or changing your visit time in one chat.",
  },
  {
    icon: Bell,
    title: "Helpful Visit Reminders",
    desc: "Get a polite WhatsApp reminder before your scheduled follow-up visit.",
  },
  {
    icon: Lock,
    title: "You Control Your Permission",
    desc: "Only connect with clinics you approve. Reply STOP anytime to pause WhatsApp messages.",
  },
  {
    icon: ShieldCheck,
    title: "Verified Labs & Pharmacies",
    desc: "Coordinate home blood tests or prescription medicines through checked local partners.",
  },
  {
    icon: CheckCircle2,
    title: "Optional Patient Portal",
    desc: "Want to check your appointments online? Sign in simply with your mobile number + OTP.",
  },
];

export default function ForPatientsPage() {
  return (
    <div>
      <section className="hero-ambient border-b border-slate-100 py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-700">
            For Patients &amp; Families
          </span>
          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
            Stay connected with your doctor{" "}
            <span className="text-blue-600">on WhatsApp.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            No confusing apps or passwords. Just clear reminders, easy appointment requests, and safe access to local labs and pharmacies.
          </p>
          <div className="mt-8">
            <Link href="/login">
              <Button variant="secondary" size="lg">
                Open Optional Patient Portal
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {ITEMS.map((item) => (
            <Card key={item.title} className="transition-shadow hover:shadow-md">
              <CardContent className="p-7">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <item.icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-base font-bold text-slate-950">{item.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
