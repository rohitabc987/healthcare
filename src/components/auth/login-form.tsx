"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  type ConfirmationResult,
} from "firebase/auth";
import { Phone, ShieldCheck, KeyRound } from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { DemoBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import {
  getFirebaseClientAuth,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";

interface DemoAccountHint {
  role: string;
  phone: string;
  displayPhone: string;
  label: string;
}

declare global {
  interface Window {
    recaptchaVerifier?: RecaptchaVerifier;
  }
}

function toE164Indian(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.startsWith("91") && digits.length === 12) return `+${digits}`;
  return `+${digits}`;
}

export function LoginForm({
  demoMode,
  otpProvider = "whatsapp",
  demoAccounts,
}: {
  demoMode: boolean;
  otpProvider?: "whatsapp" | "firebase" | "mock";
  demoAccounts: DemoAccountHint[];
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [phone, setPhone] = React.useState("");
  const [otp, setOtp] = React.useState("");
  const [step, setStep] = React.useState<"phone" | "otp">("phone");
  const [demoHint, setDemoHint] = React.useState<string | null>(null);
  const [confirmation, setConfirmation] = React.useState<ConfirmationResult | null>(null);
  const [loading, setLoading] = React.useState(false);

  const useFirebasePhoneAuth =
    otpProvider === "firebase" && !demoMode && isFirebaseClientConfigured();

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) {
      showToast("Enter a valid 10-digit mobile number.", "error");
      return;
    }

    setLoading(true);
    try {
      if (useFirebasePhoneAuth) {
        const auth = getFirebaseClientAuth();
        if (!window.recaptchaVerifier) {
          window.recaptchaVerifier = new RecaptchaVerifier(
            auth,
            "firebase-recaptcha-container",
            { size: "invisible" }
          );
        }
        const e164 = toE164Indian(phone);
        const result = await signInWithPhoneNumber(
          auth,
          e164,
          window.recaptchaVerifier
        );
        setConfirmation(result);
        setStep("otp");
        showToast(`OTP sent via SMS to ${e164}.`, "success");
        return;
      }

      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not send OTP.", "error");
        return;
      }
      setDemoHint(json.demoOtpHint || null);
      setStep("otp");
      showToast(json.message || "OTP requested.", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to send OTP.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (otp.trim().length !== 6) {
      showToast("Enter the 6-digit OTP code.", "error");
      return;
    }

    setLoading(true);
    try {
      let body: Record<string, string>;
      if (useFirebasePhoneAuth && confirmation) {
        const cred = await confirmation.confirm(otp.trim());
        const idToken = await cred.user.getIdToken();
        body = { idToken };
      } else {
        body = { phone, otp: otp.trim() };
      }

      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "OTP verification failed.", "error");
        return;
      }

      showToast(`Signed in as ${json.user.fullName}`, "success");
      router.push(json.redirectTo || "/dashboard");
      router.refresh();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Verification error.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="hero-ambient flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div id="firebase-recaptcha-container" />
      <BrandLogo />
      <div className="mt-8 grid w-full max-w-4xl gap-6 lg:grid-cols-12">
        <Card className="rounded-3xl lg:col-span-6">
          <CardContent className="p-8">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
              Sign in with Mobile Number
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              No passwords to remember. We&apos;ll send a quick 6-digit OTP
              {useFirebasePhoneAuth
                ? " via SMS."
                : otpProvider === "whatsapp"
                ? " on WhatsApp."
                : " (Demo Mode active)."}
            </p>

            {step === "phone" ? (
              <form onSubmit={handleRequestOtp} className="mt-6 space-y-4">
                <div>
                  <Label htmlFor="login-phone">Registered Mobile Number</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <Input
                      id="login-phone"
                      type="tel"
                      required
                      autoComplete="tel"
                      placeholder="+91 98390 01101"
                      className="pl-9"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </div>

                <Button type="submit" disabled={loading} className="w-full">
                  {loading ? "Sending OTP..." : "Send OTP"}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
                <div className="rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-900">
                  Enter the 6-digit OTP sent to <strong>{toE164Indian(phone)}</strong>.
                  {demoHint && (
                    <span className="ml-1 font-semibold text-amber-800">
                      (DEMO OTP: {demoHint})
                    </span>
                  )}
                </div>

                <div>
                  <Label htmlFor="login-otp">6-Digit OTP</Label>
                  <div className="relative">
                    <KeyRound className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <Input
                      id="login-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      placeholder="123456"
                      className="pl-9 tracking-[0.25em] font-semibold"
                      value={otp}
                      onChange={(e) =>
                        setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                    />
                  </div>
                </div>

                <Button type="submit" disabled={loading} className="w-full">
                  {loading ? "Verifying..." : "Verify OTP & Sign In"}
                </Button>

                <button
                  type="button"
                  onClick={() => {
                    setStep("phone");
                    setOtp("");
                    setDemoHint(null);
                  }}
                  className="block w-full text-center text-xs font-medium text-sky-700 hover:underline"
                >
                  Change mobile number
                </button>
              </form>
            )}

            <p className="mt-6 text-center text-xs text-slate-500">
              Want to onboard your clinic?{" "}
              <Link href="/contact#book-demo" className="font-semibold text-blue-700 hover:underline">
                Request a demo
              </Link>
            </p>
          </CardContent>
        </Card>

        {demoMode ? (
          <Card className="border-amber-200 bg-amber-50/40 lg:col-span-6">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Demo Mobile Numbers
                </h2>
                <DemoBadge />
              </div>
              <p className="mt-1.5 text-xs text-slate-600">
                Firebase credentials are not configured yet, so local Demo Mode is active. Click any role to autofill its mobile number, then use OTP{" "}
                <strong className="font-mono">123456</strong>.
              </p>
              <div className="mt-4 space-y-2">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.phone}
                    type="button"
                    onClick={() => {
                      setPhone(acc.displayPhone);
                      setStep("phone");
                      setOtp("");
                      setDemoHint(null);
                    }}
                    className="flex w-full items-center justify-between rounded-lg border border-amber-200/80 bg-white px-3.5 py-2.5 text-left transition hover:border-sky-400 hover:bg-sky-50/40"
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        {acc.role} — {acc.label}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {acc.displayPhone}
                      </p>
                    </div>
                    <span className="text-[11px] font-medium text-sky-700">Use</span>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="lg:col-span-6">
            <CardContent className="flex h-full flex-col justify-center p-7">
              <ShieldCheck className="h-8 w-8 text-sky-700" />
              <h2 className="mt-4 text-lg font-semibold text-slate-900">
                {useFirebasePhoneAuth
                  ? "Firebase Phone Auth Security"
                  : "WhatsApp OTP Security"}
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                {useFirebasePhoneAuth
                  ? "Sign-in uses SMS OTP verification backed by Firebase Authentication and clinic-scoped custom claims in Cloud Firestore Security Rules."
                  : "Sign-in sends a single-use, 5-minute verification code directly through the official Meta WhatsApp Business Cloud API with clinic-scoped access control."}
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
