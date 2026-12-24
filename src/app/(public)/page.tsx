import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Baby,
  Bell,
  Bone,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  Clock,
  Database,
  Eye,
  FlaskConical,
  Heart,
  Hospital,
  ListOrdered,
  Lock,
  MessageCircle,
  MessageSquare,
  PhoneCall,
  Pill,
  QrCode,
  Server,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Stethoscope,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { DemoBookingCard } from "@/components/public/demo-booking-card";
import { JourneyTabs } from "@/components/public/journey-tabs";
import { APP_BRAND } from "@/lib/constants";

const STRIP_ITEMS = [
  { icon: CalendarCheck, label: "Appointments" },
  { icon: Clock, label: "Follow-up reminders" },
  { icon: MessageSquare, label: "WhatsApp inbox" },
  { icon: QrCode, label: "QR check-in" },
];

const HOW_IT_WORKS_CARDS = [
  {
    num: "1",
    icon: QrCode,
    title: "Connect",
    desc: "Patients scan your reception QR code and connect with your clinic on WhatsApp — no app download needed.",
  },
  {
    num: "2",
    icon: Zap,
    title: "Respond",
    desc: "Your front desk replies from one shared inbox with delivery ticks, saved templates, and patient history.",
  },
  {
    num: "3",
    icon: CalendarCheck,
    title: "Book and remind",
    desc: "Schedule conflict-free slots and send polite, consent-based WhatsApp reminders ahead of follow-up visits.",
  },
  {
    num: "4",
    icon: TrendingUp,
    title: "Follow up and retain",
    desc: "Track overdue follow-ups, see patient replies, and keep your clinic top-of-mind after every visit.",
  },
];

const IMPACT_CARDS = [
  {
    icon: QrCode,
    metric: "1 QR",
    desc: "code at your reception desk connects every patient directly to your clinic on WhatsApp without downloading an app.",
  },
  {
    icon: CalendarCheck,
    metric: "0 Overlaps",
    desc: "automatic doctor-wise slot validation prevents double-booked appointments before they reach the waiting room.",
  },
  {
    icon: MessageCircle,
    metric: "24×7",
    desc: "ready WhatsApp intake and shared clinic inbox so patient enquiries stay organized beyond desk phone hours.",
  },
];

const SPECIALTIES = [
  { icon: Stethoscope, label: "General medicine" },
  { icon: Heart, label: "OBG & gynaecology" },
  { icon: Bone, label: "Orthopaedics" },
  { icon: Eye, label: "Ophthalmology" },
  { icon: Baby, label: "Paediatrics" },
  { icon: Sparkles, label: "Dermatology" },
  { icon: Activity, label: "Diabetology" },
  { icon: Heart, label: "Cardiology" },
  { icon: Hospital, label: "Multi-doctor polyclinics" },
  { icon: Sparkles, label: "and many more" },
];

const DATA_PROTECTION_CARDS = [
  {
    icon: Database,
    title: "You own your data",
    desc: "Your patient relationships remain yours. Records are strictly isolated per clinic and never sold or merged across clinics.",
  },
  {
    icon: ShieldCheck,
    title: "Role-protected access",
    desc: "Doctors and owners see clinical notes and prescriptions. Front-desk staff only view scheduling and chat details.",
  },
  {
    icon: Lock,
    title: "Protected in transit",
    desc: "Traffic is encrypted over HTTPS with signed webhooks, OTP-based mobile login, and audited administrative actions.",
  },
  {
    icon: Server,
    title: "Consent & STOP control",
    desc: "Every clinic stores separate WhatsApp consent. Replying STOP immediately pauses automated reminders for that patient.",
  },
];

const FAQS = [
  {
    q: "Do we need to stop using our existing billing software?",
    a: "No. Keep your billing software exactly as it is. Our platform sits beside it to handle what billing software does not — WhatsApp chat, appointment scheduling, and follow-up reminders.",
  },
  {
    q: "Do patients have to download a mobile app?",
    a: "No. Patients simply scan your clinic QR code and message you on WhatsApp — the app they already use every day.",
  },
  {
    q: "Is it easy for front-desk staff to adopt?",
    a: "Yes. The shared inbox is designed like familiar messaging software, and staff sign in securely with their mobile number and a 6-digit OTP.",
  },
  {
    q: "Can another clinic see my patient list?",
    a: "Never. Every clinic has its own separate space. Even if a patient visits two clinics, their records and permission stay completely separate.",
  },
  {
    q: "Can receptionists read private clinical notes or prescriptions?",
    a: "No. Only doctors and the clinic owner can view private follow-up notes and prescriptions. Receptionists only see scheduling details.",
  },
];

export default function HomePage() {
  const siteUrl = APP_BRAND.url.replace(/\/$/, "");
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: APP_BRAND.legalEntityName,
        alternateName: APP_BRAND.name,
        url: siteUrl,
        logo: `${siteUrl}/logo-icon-1024.png`,
        image: `${siteUrl}/og-image.png`,
        email: APP_BRAND.supportEmail,
        telephone: APP_BRAND.supportPhone,
        address: {
          "@type": "PostalAddress",
          addressLocality: "Azamgarh",
          addressRegion: "Uttar Pradesh",
          addressCountry: "IN",
        },
      },
      {
        "@type": "SoftwareApplication",
        name: APP_BRAND.name,
        applicationCategory: "HealthApplication",
        operatingSystem: "Web, WhatsApp",
        description: APP_BRAND.positioning,
        url: siteUrl,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "INR",
          description: "Guided clinic pilot onboarding",
        },
      },
    ],
  };

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* ─── HERO ──────────────────────────────────────────────────────────── */}
      <section className="hero-ambient overflow-hidden border-b border-slate-100 pb-16 pt-12 sm:pt-16 lg:pt-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-4xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white py-1.5 pl-1.5 pr-4 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.08)]">
              <span className="flex items-center -space-x-1" aria-hidden="true">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-white">
                  <MessageCircle className="h-3.5 w-3.5" />
                </span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-white ring-2 ring-white">
                  <Stethoscope className="h-3.5 w-3.5" />
                </span>
              </span>
              <span className="text-xs font-semibold text-slate-800 sm:text-[13px]">
                Simple WhatsApp care for clinics &amp; patients
              </span>
            </div>

            <h1 className="mt-7 text-[2.5rem] font-extrabold leading-[1.08] tracking-[-0.03em] text-slate-950 sm:text-6xl lg:text-[4.25rem]">
              Never lose a patient{" "}
              <span className="text-blue-600">after their first visit.</span>
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Manage appointments, follow-up reminders, and patient conversations on
              WhatsApp — simple for clinic staff and effortless for every patient.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Link href="/contact#book-demo">
                <Button size="lg">
                  Book a demo
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
              <Link href="/how-it-works">
                <Button variant="outline" size="lg">
                  See how it works
                </Button>
              </Link>
            </div>

            <ul
              aria-label="Key capabilities"
              className="mt-9 flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-sm font-medium text-slate-700"
            >
              {STRIP_ITEMS.map((item) => (
                <li key={item.label} className="inline-flex items-center gap-1.5">
                  <item.icon className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>

            <p className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <ShieldCheck className="h-4 w-4 text-blue-600" aria-hidden="true" />
              Powered by the official WhatsApp Business API
            </p>
          </div>

          {/* 4-Card Modern Product Showcase Row */}
          <div
            aria-label="Sample preview of the platform"
            className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {/* Card 1: Follow-up Tracker */}
            <Reveal delayMs={0}>
              <div className="showcase-card h-full rounded-2xl border border-slate-200/80 bg-white p-5 transition-transform duration-200 motion-safe:hover:-translate-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                  <Clock className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  <span>Follow-up tracker</span>
                </div>
                <ul className="mt-4 space-y-3 text-xs">
                  {[
                    { name: "Routine review", status: "Booked", cls: "bg-blue-50 text-blue-700" },
                    { name: "BP check-in", status: "Reminded", cls: "bg-emerald-50 text-emerald-700" },
                    { name: "Fever follow-up", status: "Replied", cls: "bg-indigo-50 text-indigo-700" },
                    { name: "Sugar check", status: "Due soon", cls: "bg-amber-50 text-amber-800" },
                  ].map((row) => (
                    <li key={row.name} className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-700">{row.name}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${row.cls}`}>
                        {row.status}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>

            {/* Card 2: Clinic WhatsApp Chat */}
            <Reveal delayMs={90}>
              <div className="showcase-card h-full rounded-2xl border border-slate-200/80 bg-white p-5 transition-transform duration-200 motion-safe:hover:-translate-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                  <MessageCircle className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  <span>Your clinic&apos;s WhatsApp</span>
                </div>
                <div className="mt-4 space-y-2 text-[11.5px] leading-snug">
                  <div className="max-w-[90%] rounded-2xl rounded-bl-sm bg-slate-100 px-3 py-2 text-slate-800">
                    Hi, I need a follow-up visit tomorrow morning.
                  </div>
                  <div className="ml-auto max-w-[92%] rounded-2xl rounded-br-sm bg-blue-600 px-3 py-2 text-white">
                    Dr. Verma has 10:30 AM and 11:45 AM. Which works?
                  </div>
                  <div className="max-w-[60%] rounded-2xl rounded-bl-sm bg-slate-100 px-3 py-2 text-slate-800">
                    10:30 AM please
                  </div>
                  <div className="ml-auto max-w-[90%] rounded-2xl rounded-br-sm bg-blue-600 px-3 py-2 text-white">
                    Booked for 10:30 AM. See you!
                  </div>
                </div>
              </div>
            </Reveal>

            {/* Card 3: AI Voice Call (Coming soon) */}
            <Reveal delayMs={180}>
              <div className="showcase-card h-full rounded-2xl border border-slate-200/80 bg-white p-5 transition-transform duration-200 motion-safe:hover:-translate-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <PhoneCall className="h-4 w-4 text-blue-600" aria-hidden="true" />
                    <span>AI voice call</span>
                  </span>
                  <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                    Coming soon
                  </span>
                </div>

                <p className="mt-4 text-center text-xs font-bold text-slate-900">
                  Appointment reminder call
                </p>

                <div
                  aria-hidden="true"
                  className="mt-3 flex h-9 items-center justify-center gap-1"
                >
                  {[10, 20, 9, 28, 16, 26, 12, 22, 32, 18, 11, 24, 14, 18].map(
                    (h, idx) => (
                      <span
                        key={idx}
                        className="w-1 rounded-full bg-gradient-to-b from-blue-500 to-blue-700 opacity-85"
                        style={{ height: `${h}px` }}
                      />
                    )
                  )}
                </div>

                <ul className="mt-4 space-y-2.5 text-xs">
                  {[
                    { label: "Appointment reminder", status: "Confirmed" },
                    { label: "No-show follow-up", status: "Rebooked" },
                    { label: "Feedback call", status: "Done" },
                  ].map((item) => (
                    <li key={item.label} className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                        <CheckCircle2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        {item.label}
                      </span>
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                        {item.status}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>

            {/* Card 4: Live Queue (Coming soon) */}
            <Reveal delayMs={270}>
              <div className="showcase-card h-full rounded-2xl border border-slate-200/80 bg-white p-5 transition-transform duration-200 motion-safe:hover:-translate-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <ListOrdered className="h-4 w-4 text-blue-600" aria-hidden="true" />
                    <span>Live queue</span>
                  </span>
                  <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                    Coming soon
                  </span>
                </div>

                <ul className="mt-5 space-y-3.5 text-xs">
                  <li className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-medium text-slate-700">
                      <Stethoscope className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      With the doctor
                    </span>
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                      Token 12
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-medium text-slate-700">
                      <Clock className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      Up next
                    </span>
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                      Token 13
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-medium text-slate-700">
                      <Bell className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      Patient updated on WhatsApp
                    </span>
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                      Sent
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-medium text-slate-700">
                      <Hospital className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      Waiting-room TV display
                    </span>
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                      Live
                    </span>
                  </li>
                </ul>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ─── SECTION 1: HOW IT WORKS (4 Sleek Cards) ───────────────────────── */}
      <section className="bg-[#f5f8ff] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-600">
              How it works
            </p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
              How {APP_BRAND.name} engages and retains every patient
            </h2>
            <p className="mt-3 text-base text-slate-600">
              From the first consultation to the follow-up visit, every step stays organized.
            </p>
          </Reveal>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS_CARDS.map((card, idx) => (
              <Reveal key={card.num} delayMs={idx * 80}>
                <div className="showcase-card h-full rounded-3xl border border-slate-200/70 bg-white p-7 transition-transform duration-200 motion-safe:hover:-translate-y-1">
                  <div className="flex items-center justify-between">
                    <span
                      aria-hidden="true"
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-sky-500 text-sm font-bold text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.5)]"
                    >
                      {card.num}
                    </span>
                    <card.icon className="h-5 w-5 text-blue-600" aria-hidden="true" />
                  </div>
                  <h3 className="mt-5 text-lg font-bold text-slate-950">{card.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{card.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ─── SECTION 2: SEE IT IN ACTION (Interactive 3-Tab Walkthrough) ───── */}
      <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:px-8">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-600">
            See it in action
          </p>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            Click through how it works
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Three everyday journeys, shown the way your team and your patients experience them.
          </p>
        </Reveal>

        <Reveal delayMs={120} className="mt-10">
          <JourneyTabs />
        </Reveal>
      </section>

      {/* ─── SECTION 3: WHAT CHANGES AT YOUR FRONT DESK ────────────────────── */}
      <section className="border-t border-slate-100 bg-white py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-600">
              Why clinics switch
            </p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
              What changes when {APP_BRAND.name} runs your follow-up desk
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Fewer missed follow-ups and calmer reception workflows, without replacing your billing software.
            </p>
          </Reveal>

          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {IMPACT_CARDS.map((card, idx) => (
              <Reveal key={card.metric} delayMs={idx * 90}>
                <div className="h-full rounded-3xl border border-blue-100 bg-[#f4f7ff] p-8 transition-all duration-200 hover:border-blue-200 hover:bg-[#edf3ff]">
                  <card.icon className="h-5 w-5 text-blue-600" aria-hidden="true" />
                  <p className="mt-4 text-4xl font-extrabold tracking-tight text-blue-600">
                    {card.metric}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-slate-700">{card.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ─── SECTION 4: WHO WE WORK WITH (Specialties) ─────────────────────── */}
      <section className="bg-[#f5f8ff] py-20">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
          <Reveal>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-600">
              Who we work with
            </p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
              Single-speciality clinics and multi-doctor polyclinics
            </h2>
            <p className="mt-3 text-base text-slate-600">
              {APP_BRAND.name} adapts to how your practice manages consultations and follow-ups.
            </p>
          </Reveal>

          <Reveal delayMs={120}>
            <ul className="mt-10 flex flex-wrap items-center justify-center gap-3">
              {SPECIALTIES.map((sp) => (
                <li
                  key={sp.label}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 shadow-[0_2px_8px_-4px_rgba(15,23,42,0.06)] transition-colors hover:border-blue-300"
                >
                  <sp.icon className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  <span>{sp.label}</span>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* ─── SECTION 5: DATA PROTECTION ────────────────────────────────────── */}
      <section className="bg-white py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="mx-auto max-w-3xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-600">
              Data protection
            </p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
              Your patients&apos; data stays yours
            </h2>
            <p className="mt-3 text-base leading-relaxed text-slate-600">
              Designed around India&apos;s Digital Personal Data Protection (DPDP) Act principles — every clinic keeps full ownership and control over its patient records.
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-blue-600 to-sky-500 px-4 py-2 text-xs font-semibold text-white shadow-sm">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Your data stays private
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800">
                <Database className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                You own your data
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800">
                <ShieldCheck className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                DPDP-ready design
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800">
                <Lock className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                Encrypted in transit
              </span>
            </div>
          </Reveal>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {DATA_PROTECTION_CARDS.map((card, idx) => (
              <Reveal key={card.title} delayMs={idx * 80}>
                <div className="h-full rounded-3xl border border-blue-100 bg-[#f4f7ff] p-7">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-blue-100 bg-white text-blue-600 shadow-sm">
                    <card.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 text-base font-bold text-slate-950">{card.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{card.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ─── KEEP YOUR BILLING SOFTWARE ────────────────────────────────────── */}
      <section className="border-t border-slate-100 bg-[#f5f8ff] py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-600">
              Works alongside your setup
            </p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
              Keep your billing software. We handle everything after the visit.
            </h2>
          </Reveal>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            <Reveal>
              <div className="h-full rounded-3xl border border-slate-200 bg-white p-8">
                <h3 className="text-lg font-bold text-slate-900">Your current billing software</h3>
                <p className="mt-1 text-sm text-slate-600">Great for what happens at the counter:</p>
                <ul className="mt-5 space-y-3 text-sm text-slate-700">
                  {[
                    "Prints bills and consultation receipts",
                    "Stores basic visit entries",
                    "Works only while the patient is inside your clinic",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>

            <Reveal delayMs={100}>
              <div className="h-full rounded-3xl border border-blue-200 bg-blue-50/70 p-8 shadow-sm">
                <h3 className="text-lg font-bold text-blue-950">Add {APP_BRAND.name}</h3>
                <p className="mt-1 text-sm text-blue-800">Takes care of patients after they walk out:</p>
                <ul className="mt-5 space-y-3 text-sm text-slate-800">
                  {[
                    "Connects every patient to your clinic on WhatsApp via QR code",
                    "Sends polite reminders so fewer follow-ups are missed",
                    "Gives reception one shared inbox — no personal phone chaos",
                    "Keeps doctor notes private from front-desk staff",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ─── FOR CLINICS & FOR PATIENTS ────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <Reveal>
            <div className="h-full rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                For Doctors &amp; Clinics
              </span>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
                Calmer front desk. More organized follow-ups.
              </h2>
              <ul className="mt-6 space-y-3 text-sm text-slate-700">
                {[
                  "Shared WhatsApp inbox for your whole reception team",
                  "Stop double-booking with automatic time-slot checks",
                  "See pending follow-ups, unread chats, and daily schedule at a glance",
                  "Sign in with mobile number + OTP (no passwords to forget)",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link href="/for-clinics" className="mt-8 inline-block">
                <Button>Explore clinic tools</Button>
              </Link>
            </div>
          </Reveal>

          <Reveal delayMs={100}>
            <div className="h-full rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                For Patients &amp; Families
              </span>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
                Reach your trusted doctor right on WhatsApp.
              </h2>
              <ul className="mt-6 space-y-3 text-sm text-slate-700">
                {[
                  "No app download, no long sign-up forms",
                  "Quickly ask for timings or request your next visit",
                  "Helpful reminders before your follow-up date (reply STOP anytime)",
                  "Book home blood tests & verified prescription deliveries",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link href="/for-patients" className="mt-8 inline-block">
                <Button variant="secondary">See patient benefits</Button>
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ─── ACCESSIBLE FAQ ACCORDION ──────────────────────────────────────── */}
      <section className="mx-auto max-w-3xl px-4 pb-20 sm:px-6 lg:px-8">
        <Reveal>
          <h2 className="text-center text-3xl font-extrabold tracking-tight text-slate-950">
            Common questions
          </h2>
          <div className="mt-10 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {FAQS.map((faq) => (
              <details key={faq.q} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 text-left text-[15px] font-semibold text-slate-900 transition-colors hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600">
                  <span>{faq.q}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className="h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-180 group-open:text-blue-600"
                  />
                </summary>
                <div className="px-6 pb-5 text-sm leading-relaxed text-slate-600">
                  {faq.a}
                </div>
              </details>
            ))}
          </div>
        </Reveal>
      </section>

      {/* ─── BOOK A DEMO ───────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6 lg:px-8">
        <Reveal>
          <DemoBookingCard />
        </Reveal>
      </section>
    </div>
  );
}
