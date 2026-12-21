import Link from "next/link";
import { Button } from "@/components/ui/button";
import { APP_BRAND } from "@/lib/constants";

const WORKFLOW = [
  {
    step: "1",
    title: "Clinic registers & gets its unique QR code",
    desc: `A clinic signs up on ${APP_BRAND.name}, adds its doctors and receptionists, and downloads a unique clinic-coded WhatsApp QR standee.`,
  },
  {
    step: "2",
    title: "Patient scans the clinic QR code",
    desc: `After visiting the clinic, the patient scans the QR code. WhatsApp opens with a prefilled message containing the clinic's secure identifier.`,
  },
  {
    step: "3",
    title: "Explicit confirmation & isolated registration",
    desc: "The platform identifies the clinic from the verified clinic code, asks the patient to confirm the association, and stores consent separately for that clinic.",
  },
  {
    step: "4",
    title: "Reception handles inbox & appointments",
    desc: "Messages arrive live in the clinic's 3-panel WhatsApp inbox. Receptionists reply, register details, and book conflict-free appointments.",
  },
  {
    step: "5",
    title: "Doctor records follow-up date",
    desc: "Post-consultation, the doctor sets a follow-up date. A reminder job queues an approved template message subject to patient WhatsApp consent.",
  },
  {
    step: "6",
    title: "Diagnostic & pharmacy coordination",
    desc: "When needed, clinics coordinate diagnostic test bookings or verified prescription-based medicine requests with approved local partners.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
        How It Works
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
        Built around WhatsApp — the tool your patients already trust
      </h1>
      <div className="mt-10 space-y-4">
        {WORKFLOW.map((item) => (
          <div
            key={item.step}
            className="flex gap-4 rounded-xl border border-slate-200 bg-white p-6"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-700 text-sm font-bold text-white">
              {item.step}
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">{item.title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-10 flex gap-3">
        <Link href="/get-started"><Button size="lg">Get Started as a Clinic</Button></Link>
        <Link href="/login"><Button variant="outline" size="lg">Try Demo Workspace</Button></Link>
      </div>
    </div>
  );
}
