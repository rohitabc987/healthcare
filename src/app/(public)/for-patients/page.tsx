import Link from "next/link";
import { Bell, CheckCircle2, Lock, MessageCircle, ShieldCheck, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { APP_BRAND } from "@/lib/constants";

export default function ForPatientsPage() {
  const items = [
    { icon: Smartphone, title: "No Compulsory App Download", desc: "Connect with your clinic directly on WhatsApp by scanning their reception QR code." },
    { icon: MessageCircle, title: "Easy Clinic Communication", desc: "Ask about clinic timings, appointment slots, or rescheduling right from your chat." },
    { icon: Bell, title: "Helpful Follow-up Reminders", desc: "Receive generic administrative reminders when your doctor schedules a follow-up visit." },
    { icon: Lock, title: "Privacy & Consent Control", desc: "Confirm each clinic association explicitly. Reply STOP anytime to withdraw WhatsApp consent." },
    { icon: ShieldCheck, title: "Verified Care Partners", desc: "Request lab home collection or prescription fulfilment through approved local partners." },
    { icon: CheckCircle2, title: "Optional Patient Portal", desc: "View your own appointments, linked clinics, and communication preferences online." },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">For Patients</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Stay connected with your trusted clinic on WhatsApp
        </h1>
        <p className="mt-4 text-base text-slate-600">
          {APP_BRAND.name} makes coordinating appointments, follow-up reminders, diagnostic tests, and prescription orders simple and transparent — while keeping sensitive medical information protected.
        </p>
        <div className="mt-6">
          <Link href="/login"><Button variant="secondary">Open Optional Patient Portal</Button></Link>
        </div>
      </div>

      <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <Card key={item.title}>
            <CardContent className="p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                <item.icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">{item.title}</h2>
              <p className="mt-2 text-sm text-slate-600">{item.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
