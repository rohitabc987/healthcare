import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  FlaskConical,
  MessageSquare,
  Pill,
  QrCode,
  ShieldCheck,
  Smartphone,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ContactForm } from "@/components/public/contact-form";
import { APP_BRAND } from "@/lib/constants";

const PROBLEMS = [
  "Patients do not return for scheduled follow-up visits.",
  "Receptionists manually answer repeated appointment enquiries by phone.",
  "Patient details are scattered across paper registers and notebooks.",
  "Clinics struggle to stay connected with patients after the first visit.",
  "Patients have trouble coordinating appointments, tests, and medicines.",
];

const SOLUTIONS = [
  {
    icon: QrCode,
    title: "Clinic-Specific QR Onboarding",
    desc: "Each clinic receives a unique QR code that connects patients to the right clinic on WhatsApp without cross-clinic mixing.",
  },
  {
    icon: MessageSquare,
    title: "Shared Clinic WhatsApp Inbox",
    desc: "Receptionists handle appointment queries, confirmations, and opt-in updates from one simple web inbox.",
  },
  {
    icon: CalendarCheck,
    title: "Structured Follow-Up Scheduling",
    desc: "Doctors log follow-up dates after consultation; automated reminders prompt patients to rebook on time.",
  },
  {
    icon: ClipboardList,
    title: "Organised Clinic Records",
    desc: "Maintain clinic-scoped patient profiles, appointment histories, consent records, and role-protected clinical notes.",
  },
];

const STEPS = [
  { num: "01", title: "Patient visits clinic", desc: "A patient walks in for their consultation at your clinic." },
  { num: "02", title: "Scans clinic QR code", desc: "They scan your reception QR standee using their phone camera." },
  { num: "03", title: "Connects on WhatsApp", desc: "A prefilled message identifies your clinic and asks for confirmation." },
  { num: "04", title: "Clinic manages records", desc: "Staff manage profiles, bookings, and communication in one dashboard." },
  { num: "05", title: "Follow-up reminders", desc: "Generic administrative reminders are sent when permitted by consent." },
  { num: "06", title: "Tests & pharmacy requests", desc: "Coordinate verified diagnostic lab bookings and prescription orders." },
];

const FAQS = [
  {
    q: "Do patients need to download a mobile app?",
    a: "No. Patients interact with your clinic through WhatsApp — the app they already use every day. An optional web portal is available if they want to review their visits or manage consent.",
  },
  {
    q: "Is patient data kept separate between clinics?",
    a: "Yes. Every clinic is strictly isolated with multi-tenant access controls and separate clinic-patient consent records. A patient visiting two clinics is never automatically merged across clinics.",
  },
  {
    q: "Does this replace my doctor's medical judgement?",
    a: `Never. ${APP_BRAND.name} handles administrative coordination, scheduling, and generic reminders only. All clinical decisions, prescriptions, and test authorizations remain with registered medical practitioners.`,
  },
  {
    q: "Do receptionists see sensitive clinical notes or prescriptions?",
    a: "No. Role-based permissions restrict clinical follow-up notes and prescription contents to doctors and clinic owners. Receptionists see only administrative scheduling details.",
  },
  {
    q: "Is sensitive medical data sent directly over WhatsApp?",
    a: "No. WhatsApp is used for administrative communication, appointment coordination, and generic reminders. Detailed reports and prescriptions stay inside access-controlled channels.",
  },
];

export default function HomePage() {
  return (
    <div>
      {/* Hero */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              WhatsApp-First Platform · Starting in {APP_BRAND.primaryCities.join(" & ")}
            </span>
            <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
              {APP_BRAND.tagline}
            </h1>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-slate-600">
              {APP_BRAND.subheadline}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/get-started">
                <Button size="lg">
                  Get Started as a Clinic
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/how-it-works">
                <Button variant="outline" size="lg">
                  Explore How It Works
                </Button>
              </Link>
            </div>
            <p className="mt-5 text-xs text-slate-500">
              Built for independent clinics & doctors · Official Meta WhatsApp Cloud API architecture · No compulsory app download for patients
            </p>
          </div>

          {/* Clean illustrative product preview card */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 shadow-sm">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <p className="text-xs font-medium text-slate-500">Clinic Workflow Preview</p>
                  <p className="text-sm font-semibold text-slate-900">
                    {APP_BRAND.name} Reception Desk
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                  Tenant Isolated
                </span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {[
                  { label: "WhatsApp Inbox", value: "Live sync", icon: MessageSquare },
                  { label: "QR Onboarding", value: "Clinic-coded", icon: QrCode },
                  { label: "Follow-up Desk", value: "Consent-gated", icon: Clock },
                  { label: "Care Network", value: "Labs & Rx", icon: FlaskConical },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-lg border border-slate-100 bg-slate-50 p-3.5"
                  >
                    <item.icon className="h-4 w-4 text-sky-700" />
                    <p className="mt-2 text-xs text-slate-500">{item.label}</p>
                    <p className="text-sm font-semibold text-slate-900">{item.value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-lg border border-sky-100 bg-sky-50/70 p-3 text-xs text-sky-900">
                Sample QR text: <code className="font-mono font-semibold">Hello {APP_BRAND.name} KNP_CLINIC_101</code>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Problem */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
              The Everyday Challenge
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
              Why independent clinics lose touch after the first consultation
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Most clinics rely on paper registers and personal phones to coordinate busy OPDs. That makes structured follow-up and timely communication difficult.
            </p>
          </div>
          <div className="space-y-3 lg:col-span-7">
            {PROBLEMS.map((problem) => (
              <div
                key={problem}
                className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4"
              >
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                <p className="text-sm font-medium text-slate-800">{problem}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Solution */}
      <section className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              The {APP_BRAND.name} Solution
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
              One simple workspace built for doctors and front-desk staff
            </h2>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {SOLUTIONS.map((s) => (
              <Card key={s.title}>
                <CardContent className="p-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                    <s.icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-slate-900">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
            How It Works
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            Six simple steps from walk-in to coordinated follow-up
          </h2>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {STEPS.map((st) => (
            <div
              key={st.num}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <span className="text-xs font-bold tracking-wider text-teal-700">
                STEP {st.num}
              </span>
              <h3 className="mt-2 text-base font-semibold text-slate-900">{st.title}</h3>
              <p className="mt-1.5 text-sm text-slate-600">{st.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* For Clinics & For Patients */}
      <section className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <Card className="border-sky-100 bg-sky-50/40">
            <CardContent className="p-7">
              <div className="flex items-center gap-2 text-sky-800">
                <Users className="h-5 w-5" />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  For Clinics
                </span>
              </div>
              <h3 className="mt-3 text-2xl font-bold text-slate-900">
                Organised retention & front-desk operations
              </h3>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                {[
                  "Shared WhatsApp patient inbox with delivery & read status",
                  "Clinic-scoped patient management & consent tracking",
                  "Appointment scheduling with overlap prevention",
                  "Automated follow-up reminder queue",
                  "Patient engagement & clinic analytics",
                  "Role-based access for owners, doctors & receptionists",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link href="/for-clinics" className="mt-6 inline-block">
                <Button variant="outline">Explore Clinic Features</Button>
              </Link>
            </CardContent>
          </Card>

          <Card className="border-teal-100 bg-teal-50/40">
            <CardContent className="p-7">
              <div className="flex items-center gap-2 text-teal-800">
                <Smartphone className="h-5 w-5" />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  For Patients
                </span>
              </div>
              <h3 className="mt-3 text-2xl font-bold text-slate-900">
                Simple clinic updates where patients already chat
              </h3>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                {[
                  "No compulsory app download required",
                  "Easy appointment requests via clinic WhatsApp",
                  "Generic follow-up reminders with one-reply opt-out (STOP)",
                  "Clear clinic confirmation before linking records",
                  "Access to verified diagnostic labs & licensed pharmacies",
                  "Optional secure patient portal for consent & visit history",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link href="/for-patients" className="mt-6 inline-block">
                <Button variant="secondary">Explore Patient Experience</Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Services preview */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <FlaskConical className="h-6 w-6 text-sky-700" />
            <h3 className="mt-3 text-lg font-semibold text-slate-900">
              Diagnostic Laboratory Coordination
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Request tests from verified local laboratories with home collection or lab visit options, manual confirmation workflows, and clinical authorization checks.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <Pill className="h-6 w-6 text-teal-700" />
            <h3 className="mt-3 text-lg font-semibold text-slate-900">
              Prescription-Based Pharmacy Ordering
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Submit verified prescriptions strictly to licensed partner pharmacies. Orders require pharmacist verification and patient approval before fulfilment.
            </p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-3xl font-bold tracking-tight text-slate-900">
            Frequently Asked Questions
          </h2>
          <div className="mt-10 space-y-4">
            {FAQS.map((faq) => (
              <div key={faq.q} className="rounded-xl border border-slate-200 bg-slate-50 p-5">
                <h3 className="text-sm font-semibold text-slate-900">{faq.q}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact section */}
      <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
              Get In Touch
            </p>
            <h2 className="mt-2 text-2xl font-bold text-slate-900">
              Ready to streamline your clinic?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Book a walkthrough for your clinic in {APP_BRAND.primaryCities.join(" or ")} or create your account directly to explore the platform in Demo Mode.
            </p>
            <div className="mt-6 space-y-2 text-xs text-slate-500">
              <p>Email: {APP_BRAND.supportEmail}</p>
              <p>Phone: {APP_BRAND.supportPhone}</p>
              <p>Office: {APP_BRAND.officeAddress}</p>
            </div>
          </div>
          <div className="lg:col-span-7">
            <ContactForm />
          </div>
        </div>
      </section>
    </div>
  );
}
