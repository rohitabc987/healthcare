import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CalendarCheck,
  MessageSquare,
  QrCode,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { APP_BRAND } from "@/lib/constants";

export const metadata: Metadata = {
  title: "For Clinics — WhatsApp Follow-ups & Appointments",
  description: `Reduce missed follow-ups with ${APP_BRAND.name}. Give your clinic a QR check-in, conflict-free appointment scheduling, and WhatsApp follow-up reminders.`,
  alternates: { canonical: "/for-clinics" },
};

const CLINIC_MODULES = [
  {
    icon: MessageSquare,
    title: "One Shared WhatsApp Inbox",
    desc: "Stop juggling chats on personal phones. Your reception team replies from one simple screen with read ticks and patient notes.",
  },
  {
    icon: QrCode,
    title: "Your Clinic’s Own QR Code",
    desc: "Print a QR standee for your desk. Patients scan it and message your clinic right away — no app download needed.",
  },
  {
    icon: Users,
    title: "Organized Patient List",
    desc: "Find any patient by name or mobile number in seconds. View past visits, follow-ups, and WhatsApp permission status.",
  },
  {
    icon: CalendarCheck,
    title: "No More Double-Bookings",
    desc: "Set each doctor’s timings once. The calendar blocks overlapping slots automatically and sends polite confirmations.",
  },
  {
    icon: ShieldCheck,
    title: "Private Doctor Notes",
    desc: "Receptionists only see booking details. Private clinical notes and prescriptions stay visible strictly to doctors and owners.",
  },
  {
    icon: BarChart3,
    title: "Simple Owner Dashboard",
    desc: "Check today’s visits, pending follow-ups, unread WhatsApp chats, lab requests, and medicine orders at a glance.",
  },
];

export default function ForClinicsPage() {
  return (
    <div>
      <section className="hero-ambient border-b border-slate-100 py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <span className="inline-flex rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-700">
            For Doctors &amp; Clinics
          </span>
          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
            Keep your billing software.{" "}
            <span className="text-blue-600">Fix missed follow-ups.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Designed for independent clinics, specialty practices, and growing polyclinics across India.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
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
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {CLINIC_MODULES.map((m) => (
            <Card key={m.title} className="transition-shadow hover:shadow-md">
              <CardContent className="p-7">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <m.icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-base font-bold text-slate-950">{m.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{m.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
