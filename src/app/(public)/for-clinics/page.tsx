import Link from "next/link";
import { CalendarCheck, BarChart3, MessageSquare, QrCode, Shield, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { APP_BRAND } from "@/lib/constants";

const CLINIC_MODULES = [
  { icon: MessageSquare, title: "WhatsApp Patient Inbox", desc: "A 3-panel reception inbox with search, filters, delivery/read statuses, patient context, and real-time updates." },
  { icon: QrCode, title: "Unique Clinic QR Code", desc: "Generate and print a clinic-specific QR code that routes patients directly to your clinic workspace." },
  { icon: Users, title: "Patient Management", desc: "Maintain structured records, visit history, WhatsApp consent status, and authorised exports." },
  { icon: CalendarCheck, title: "Appointment Scheduling", desc: "Manage daily & weekly doctor schedules with automatic overlap prevention and WhatsApp confirmations." },
  { icon: Shield, title: "Role-Based Access Control", desc: "Keep clinical follow-up notes and prescriptions restricted to doctors and clinic owners — not receptionists." },
  { icon: BarChart3, title: "Clinic Analytics", desc: "Track total patients, scheduled vs completed follow-ups, unread chats, lab bookings, and medicine orders." },
];

export default function ForClinicsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">For Clinics & Doctors</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Simple clinic software designed for independent practices
        </h1>
        <p className="mt-4 text-base text-slate-600">
          {APP_BRAND.name} helps clinics in {APP_BRAND.primaryCities.join(", ")} and growing Indian cities maintain organized patient communication after consultation — without complex training for front-desk staff.
        </p>
        <div className="mt-6 flex gap-3">
          <Link href="/get-started"><Button>Register Your Clinic</Button></Link>
          <Link href="/login"><Button variant="outline">Clinic Login</Button></Link>
        </div>
      </div>

      <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {CLINIC_MODULES.map((m) => (
          <Card key={m.title}>
            <CardContent className="p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                <m.icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">{m.title}</h2>
              <p className="mt-2 text-sm text-slate-600">{m.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
