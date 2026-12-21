"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  type ConfirmationResult,
} from "firebase/auth";
import { BrandLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { APP_BRAND } from "@/lib/constants";
import {
  getFirebaseClientAuth,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";

function toE164Indian(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.startsWith("91") && digits.length === 12) return `+${digits}`;
  return `+${digits}`;
}

export default function GetStartedPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [loading, setLoading] = React.useState(false);
  const [otpStep, setOtpStep] = React.useState(false);
  const [otpCode, setOtpCode] = React.useState("");
  const [confirmation, setConfirmation] = React.useState<ConfirmationResult | null>(null);
  const [form, setForm] = React.useState({
    clinicName: "",
    ownerName: "",
    specialization: "General Medicine",
    city: "",
    state: "Uttar Pradesh",
    address: "",
    phone: "",
    email: "",
  });

  const needsFirebaseOtp = isFirebaseClientConfigured();

  async function finalizeRegistration(firebaseIdToken?: string) {
    const res = await fetch("/api/auth/register-clinic", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, firebaseIdToken }),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || "Could not register clinic.", "error");
      return;
    }
    showToast(
      `Clinic registered! Your QR code identifier is ${json.clinic.clinic_code}.`,
      "success"
    );
    router.push(json.redirectTo || "/dashboard");
    router.refresh();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      if (needsFirebaseOtp && !otpStep) {
        const auth = getFirebaseClientAuth();
        if (!window.recaptchaVerifier) {
          window.recaptchaVerifier = new RecaptchaVerifier(
            auth,
            "register-recaptcha-container",
            { size: "invisible" }
          );
        }
        const e164 = toE164Indian(form.phone);
        const res = await signInWithPhoneNumber(auth, e164, window.recaptchaVerifier);
        setConfirmation(res);
        setOtpStep(true);
        showToast(`Verification OTP sent to ${e164}.`, "success");
        return;
      }

      if (needsFirebaseOtp && confirmation) {
        const cred = await confirmation.confirm(otpCode.trim());
        const idToken = await cred.user.getIdToken();
        await finalizeRegistration(idToken);
        return;
      }

      await finalizeRegistration();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Network error during registration.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="hero-ambient flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div id="register-recaptcha-container" />
      <BrandLogo />
      <Card className="mt-8 w-full max-w-2xl rounded-3xl">
        <CardContent className="p-8">
          <h1 className="text-2xl font-bold text-slate-900">
            Register your clinic on {APP_BRAND.name}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create your isolated Firebase-backed clinic workspace using your mobile number — no passwords required.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="clinicName">Clinic Name *</Label>
                <Input
                  id="clinicName"
                  required
                  placeholder="e.g. Sharma Health Clinic"
                  value={form.clinicName}
                  onChange={(e) => setForm({ ...form, clinicName: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="specialization">Primary Specialization *</Label>
                <Input
                  id="specialization"
                  required
                  value={form.specialization}
                  onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="ownerName">Clinic Owner / Lead Doctor *</Label>
                <Input
                  id="ownerName"
                  required
                  placeholder="Dr. Full Name"
                  value={form.ownerName}
                  onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="phone">Owner Mobile Number (Login ID) *</Label>
                <Input
                  id="phone"
                  type="tel"
                  required
                  placeholder="+91 98XXXXXXXX"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="city">City *</Label>
                <Input
                  id="city"
                  required
                  placeholder="Your city"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="state">State *</Label>
                <Input
                  id="state"
                  required
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="address">Clinic Address *</Label>
              <Input
                id="address"
                required
                placeholder="Street, Locality, Landmark, PIN"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>

            <div>
              <Label htmlFor="email">Clinic Email (optional)</Label>
              <Input
                id="email"
                type="email"
                placeholder="clinic@example.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>

            {otpStep && (
              <div className="rounded-lg border border-sky-200 bg-sky-50 p-4">
                <Label htmlFor="reg-otp">Enter 6-digit SMS OTP sent to your mobile *</Label>
                <Input
                  id="reg-otp"
                  required
                  maxLength={6}
                  inputMode="numeric"
                  placeholder="123456"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                />
              </div>
            )}

            <p className="text-xs text-slate-500">
              By creating an account, you acknowledge the draft{" "}
              <Link href="/legal/terms" className="text-sky-700 underline">
                Terms & Conditions
              </Link>{" "}
              and{" "}
              <Link href="/legal/privacy-policy" className="text-sky-700 underline">
                Privacy Policy
              </Link>
              .
            </p>

            <Button type="submit" disabled={loading} className="w-full" size="lg">
              {loading
                ? "Processing..."
                : needsFirebaseOtp && !otpStep
                ? "Send OTP & Verify Mobile"
                : "Create Clinic Workspace"}
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-500">
            Already registered?{" "}
            <Link href="/login" className="font-semibold text-sky-700 hover:underline">
              Sign in with Mobile OTP
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
