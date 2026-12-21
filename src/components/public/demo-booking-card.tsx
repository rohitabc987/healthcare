"use client";

import * as React from "react";
import { ContactForm } from "@/components/public/contact-form";
import { APP_BRAND } from "@/lib/constants";

export function DemoBookingCard() {
  return (
    <div
      id="book-demo"
      className="grid items-center gap-10 overflow-hidden rounded-[32px] bg-gradient-to-br from-[#1d4ed8] via-[#2563eb] to-[#0ea5e9] p-8 shadow-[0_24px_50px_-20px_rgba(37,99,235,0.45)] sm:p-12 lg:grid-cols-12"
    >
      <div className="text-white lg:col-span-5">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-100">
          Book a demo
        </p>
        <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
          See {APP_BRAND.name} tailored for your clinic
        </h2>
        <p className="mt-4 text-base leading-relaxed text-blue-50">
          Share your clinic details and our team will schedule a guided product demonstration for your practice.
        </p>

        <p className="mt-6 text-sm text-blue-50">
          <a
            href={`https://wa.me/${APP_BRAND.whatsappBusinessNumber}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium underline underline-offset-4 transition hover:text-white"
          >
            Or WhatsApp us on {APP_BRAND.supportPhone}
          </a>
        </p>

        <div className="mt-7 space-y-1.5 text-xs text-blue-100">
          <p>
            <strong className="text-white">Phone:</strong> {APP_BRAND.supportPhone}
          </p>
          <p>
            <strong className="text-white">Email:</strong> {APP_BRAND.supportEmail}
          </p>
          <p>
            <strong className="text-white">Office:</strong> {APP_BRAND.officeAddress}
          </p>
        </div>

        <div className="mt-7">
          <a
            href="#contact-name"
            className="inline-flex h-11 items-center justify-center rounded-full bg-white px-6 text-sm font-semibold text-slate-950 shadow-sm transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-blue-600"
          >
            Pick a time
          </a>
        </div>
      </div>

      <div className="lg:col-span-7">
        <div className="rounded-3xl bg-white p-6 shadow-xl sm:p-8">
          <ContactForm />
        </div>
      </div>
    </div>
  );
}
