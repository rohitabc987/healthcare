"use client";

import * as React from "react";
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  MessageCircle,
  Stethoscope,
} from "lucide-react";
import { APP_BRAND } from "@/lib/constants";
import { cn } from "@/lib/utils";

type JourneyKey = "whatsapp" | "dashboard" | "followup";

interface JourneyDef {
  id: JourneyKey;
  label: string;
  steps: Array<{ title: string; desc: string }>;
  preview: React.ReactNode;
}

const JOURNEYS: JourneyDef[] = [
  {
    id: "whatsapp",
    label: "WhatsApp booking",
    steps: [
      {
        title: "Patient scans QR & says Hi",
        desc: "Opens WhatsApp straight to your clinic. No app download required.",
      },
      {
        title: "Confirms your clinic",
        desc: "Patients verify they want updates from your clinic only.",
      },
      {
        title: "Chooses a doctor & time",
        desc: "Your front desk checks availability and offers open slots.",
      },
      {
        title: "Gets instant confirmation",
        desc: "Confirmation and reminders arrive cleanly in the same chat.",
      },
    ],
    preview: (
      <div className="showcase-card rounded-3xl border border-slate-200/80 bg-white p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-sky-500 text-white">
              <Stethoscope className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-950">
                {APP_BRAND.name} Clinic
              </p>
              <p className="text-xs text-emerald-600">WhatsApp Business</p>
            </div>
          </div>
          <MessageCircle className="h-5 w-5 text-emerald-500" aria-hidden="true" />
        </div>
        <div className="mt-5 space-y-3 text-sm">
          <div className="w-fit rounded-2xl rounded-bl-sm bg-slate-100 px-4 py-2.5 text-slate-800">
            Hi, I want to book a consultation.
          </div>
          <div className="ml-auto max-w-[82%] rounded-2xl rounded-br-sm bg-gradient-to-r from-blue-600 to-sky-500 px-4 py-2.5 text-white shadow-sm">
            Welcome. Which doctor and preferred time works for you?
          </div>
          <div className="w-fit rounded-2xl rounded-bl-sm bg-slate-100 px-4 py-2.5 text-slate-800">
            Dr. Verma, tomorrow 10:30 AM
          </div>
          <div className="ml-auto max-w-[82%] rounded-2xl rounded-br-sm bg-gradient-to-r from-blue-600 to-sky-500 px-4 py-2.5 text-white shadow-sm">
            Booked for 10:30 AM. We will send a gentle reminder before your visit.
          </div>
        </div>
      </div>
    ),
  },
  {
    id: "dashboard",
    label: "Dashboard booking",
    steps: [
      {
        title: "Reception opens Appointments",
        desc: "View today’s and upcoming doctor schedules in one screen.",
      },
      {
        title: "Picks patient, doctor & slot",
        desc: "Search any patient by name or mobile number in seconds.",
      },
      {
        title: "Automatic overlap protection",
        desc: "The system prevents double-booking the same doctor time slot.",
      },
      {
        title: "Sends WhatsApp confirmation",
        desc: "One checkbox dispatches an approved confirmation template.",
      },
    ],
    preview: (
      <div className="showcase-card rounded-3xl border border-slate-200/80 bg-white p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <CalendarCheck className="h-5 w-5 text-blue-600" aria-hidden="true" />
            <p className="text-sm font-bold text-slate-950">New Appointment</p>
          </div>
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
            Slot Available
          </span>
        </div>
        <div className="mt-5 space-y-3.5 text-xs">
          {[
            { label: "Patient", value: "Rahul Sharma" },
            { label: "Doctor", value: "Dr. Arvind Verma" },
            { label: "Date & Time", value: "Tomorrow · 10:30 AM – 10:45 AM" },
            { label: "Type", value: "Follow-up Visit" },
          ].map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-3"
            >
              <span className="text-slate-500">{row.label}</span>
              <span className="font-semibold text-slate-900">{row.value}</span>
            </div>
          ))}
          <div className="flex items-center gap-2 rounded-xl bg-blue-50 px-4 py-3 font-medium text-blue-800">
            <CheckCircle2 className="h-4 w-4 text-blue-600" aria-hidden="true" />
            No overlapping slot · WhatsApp confirmation ready
          </div>
        </div>
      </div>
    ),
  },
  {
    id: "followup",
    label: "Follow-up to visit",
    steps: [
      {
        title: "Doctor sets follow-up date",
        desc: "Add a 7-day or 30-day review right after consultation.",
      },
      {
        title: "Private clinical note stays locked",
        desc: "Only doctors and owners see clinical notes — never reception.",
      },
      {
        title: "Consent-gated reminder queued",
        desc: "Skipped automatically if the patient has replied STOP.",
      },
      {
        title: "Reception tracks & rebooks",
        desc: "Follow-up status updates cleanly from Reminded to Completed.",
      },
    ],
    preview: (
      <div className="showcase-card rounded-3xl border border-slate-200/80 bg-white p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <Clock className="h-5 w-5 text-blue-600" aria-hidden="true" />
            <p className="text-sm font-bold text-slate-950">Follow-up Pipeline</p>
          </div>
          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
            Consent Checked
          </span>
        </div>
        <div className="mt-5 space-y-3 text-xs">
          {[
            { name: "Routine review (7 days)", sub: "Reminder sent on WhatsApp", badge: "Reminded", cls: "bg-teal-50 text-teal-700" },
            { name: "BP monitoring check", sub: "Patient replied YES", badge: "Responded", cls: "bg-indigo-50 text-indigo-700" },
            { name: "Post-fever follow-up", sub: "Slot confirmed 11:00 AM", badge: "Booked", cls: "bg-blue-50 text-blue-700" },
            { name: "Sugar check-in", sub: "Patient opted out (STOP)", badge: "Skipped", cls: "bg-slate-100 text-slate-600" },
          ].map((item) => (
            <div
              key={item.name}
              className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-3"
            >
              <div>
                <p className="font-semibold text-slate-900">{item.name}</p>
                <p className="text-[11px] text-slate-500">{item.sub}</p>
              </div>
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${item.cls}`}>
                {item.badge}
              </span>
            </div>
          ))}
        </div>
      </div>
    ),
  },
];

export function JourneyTabs() {
  const [activeId, setActiveId] = React.useState<JourneyKey>("whatsapp");
  const active = JOURNEYS.find((j) => j.id === activeId) || JOURNEYS[0];

  return (
    <div>
      {/* Pill tab bar */}
      <div
        role="tablist"
        aria-label="Product walkthrough journeys"
        className="flex flex-wrap items-center justify-center gap-2.5"
      >
        {JOURNEYS.map((j) => {
          const isSelected = j.id === activeId;
          return (
            <button
              key={j.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`journey-panel-${j.id}`}
              onClick={() => setActiveId(j.id)}
              className={cn(
                "min-h-[42px] rounded-full px-5 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2",
                isSelected
                  ? "bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow-[0_6px_18px_-6px_rgba(37,99,235,0.6)]"
                  : "border border-slate-200 bg-white text-slate-800 hover:border-blue-300 hover:bg-blue-50/40"
              )}
            >
              {j.label}
            </button>
          );
        })}
      </div>

      {/* Active panel */}
      <div
        id={`journey-panel-${active.id}`}
        role="tabpanel"
        key={active.id}
        className="mt-12 grid items-center gap-10 lg:grid-cols-12"
      >
        <ol className="space-y-6 lg:col-span-6">
          {active.steps.map((s, idx) => (
            <li key={s.title} className="flex items-start gap-4">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700"
              >
                {idx + 1}
              </span>
              <div>
                <h3 className="text-base font-bold text-slate-950">{s.title}</h3>
                <p className="mt-1 text-sm text-slate-600">{s.desc}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="lg:col-span-6">{active.preview}</div>
      </div>
    </div>
  );
}
