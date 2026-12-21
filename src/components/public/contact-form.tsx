"use client";

import * as React from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export function ContactForm() {
  const { showToast } = useToast();
  const [loading, setLoading] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);
  const [form, setForm] = React.useState({
    name: "",
    clinicName: "",
    city: "Kanpur",
    phone: "",
    email: "",
    message: "",
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Unable to submit form.", "error");
        return;
      }
      setSubmitted(true);
      showToast("Inquiry submitted successfully.", "success");
      setForm({
        name: "",
        clinicName: "",
        city: "Kanpur",
        phone: "",
        email: "",
        message: "",
      });
    } catch {
      showToast("Network error while sending inquiry.", "error");
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
        <h3 className="text-base font-semibold text-emerald-900">
          Thank you for reaching out
        </h3>
        <p className="mt-1 text-sm text-emerald-800">
          Our clinic onboarding team has logged your inquiry and will contact you shortly.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={() => setSubmitted(false)}
        >
          Send another message
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="contact-name">Your Name *</Label>
          <Input
            id="contact-name"
            required
            placeholder="Dr. / Staff Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>
        <div>
          <Label htmlFor="contact-clinic">Clinic Name</Label>
          <Input
            id="contact-clinic"
            placeholder="Clinic or Polyclinic Name"
            value={form.clinicName}
            onChange={(e) => setForm({ ...form, clinicName: e.target.value })}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="contact-phone">Phone / WhatsApp *</Label>
          <Input
            id="contact-phone"
            required
            placeholder="+91 98XXXXXXXX"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </div>
        <div>
          <Label htmlFor="contact-city">City</Label>
          <Input
            id="contact-city"
            placeholder="Kanpur, Varanasi..."
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
          />
        </div>
      </div>

      <div>
        <Label htmlFor="contact-email">Email Address</Label>
        <Input
          id="contact-email"
          type="email"
          placeholder="clinic@example.com"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
      </div>

      <div>
        <Label htmlFor="contact-message">How can we help? *</Label>
        <Textarea
          id="contact-message"
          required
          rows={4}
          placeholder="Tell us about your clinic, number of doctors, or questions..."
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
        />
      </div>

      <Button type="submit" disabled={loading} className="w-full sm:w-auto">
        <Send className="h-4 w-4" />
        {loading ? "Sending..." : "Submit Inquiry"}
      </Button>
    </form>
  );
}
