"use client";

import * as React from "react";
import Link from "next/link";
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  type ConfirmationResult,
} from "firebase/auth";
import { Pencil, Phone } from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { DemoBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { APP_BRAND } from "@/lib/constants";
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

const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;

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
  const { showToast } = useToast();
  const [phone, setPhone] = React.useState("");
  const [otpDigits, setOtpDigits] = React.useState<string[]>(
    Array(OTP_LENGTH).fill("")
  );
  const [step, setStep] = React.useState<"phone" | "otp">("phone");
  const [demoHint, setDemoHint] = React.useState<string | null>(null);
  const [confirmation, setConfirmation] = React.useState<ConfirmationResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [resendIn, setResendIn] = React.useState(0);

  const otpInputRefs = React.useRef<Array<HTMLInputElement | null>>([]);
  const submittingRef = React.useRef(false);

  const useFirebasePhoneAuth =
    otpProvider === "firebase" && !demoMode && isFirebaseClientConfigured();

  const otpValue = otpDigits.join("");

  // Countdown timer for Resend OTP
  React.useEffect(() => {
    if (step !== "otp" || resendIn <= 0) return;
    const timer = window.setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [step, resendIn]);

  // Auto-focus first OTP box when entering OTP step
  React.useEffect(() => {
    if (step === "otp") {
      const t = window.setTimeout(() => otpInputRefs.current[0]?.focus(), 50);
      return () => window.clearTimeout(t);
    }
  }, [step]);

  async function sendOtpRequest(): Promise<boolean> {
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
      showToast(`OTP sent to ${e164}.`, "success");
      return true;
    }

    const res = await fetch("/api/auth/otp/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone }),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || "Could not send OTP.", "error");
      return false;
    }
    setDemoHint(json.demoOtpHint || null);
    showToast(json.message || "OTP sent.", "success");
    return true;
  }

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) {
      showToast("Enter a valid 10-digit mobile number.", "error");
      return;
    }

    setLoading(true);
    try {
      const ok = await sendOtpRequest();
      if (ok) {
        setOtpDigits(Array(OTP_LENGTH).fill(""));
        setResendIn(RESEND_SECONDS);
        setStep("otp");
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to send OTP.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    if (resendIn > 0 || loading) return;
    setLoading(true);
    try {
      const ok = await sendOtpRequest();
      if (ok) {
        setOtpDigits(Array(OTP_LENGTH).fill(""));
        setResendIn(RESEND_SECONDS);
        otpInputRefs.current[0]?.focus();
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to resend OTP.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }

  const verifyCode = React.useCallback(
    async (code: string) => {
      if (code.length !== OTP_LENGTH || submittingRef.current) return;
      submittingRef.current = true;
      setLoading(true);
      try {
        let body: Record<string, string>;
        if (useFirebasePhoneAuth && confirmation) {
          const cred = await confirmation.confirm(code);
          const idToken = await cred.user.getIdToken();
          body = { idToken };
        } else {
          body = { phone, otp: code };
        }

        const res = await fetch("/api/auth/otp/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const json = await res.json();
        if (!res.ok) {
          showToast(json.error || "OTP verification failed.", "error");
          submittingRef.current = false;
          setLoading(false);
          return;
        }

        // Single clean navigation so the new HttpOnly session cookie is used immediately
        window.location.assign(json.redirectTo || "/dashboard");
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : "Verification error.",
          "error"
        );
        submittingRef.current = false;
        setLoading(false);
      }
    },
    [confirmation, phone, showToast, useFirebasePhoneAuth]
  );

  function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (otpValue.length !== OTP_LENGTH) {
      showToast("Enter the 6-digit OTP code.", "error");
      return;
    }
    void verifyCode(otpValue);
  }

  function applyDigitString(raw: string, startIndex: number) {
    const clean = raw.replace(/\D/g, "");
    if (!clean) return;

    const next = [...otpDigits];
    if (clean.length > 1) {
      // Full OTP paste / keyboard autofill
      const slice = clean.slice(0, OTP_LENGTH).split("");
      for (let i = 0; i < OTP_LENGTH; i++) {
        next[i] = slice[i] ?? "";
      }
      setOtpDigits(next);
      const focusIdx = Math.min(slice.length, OTP_LENGTH - 1);
      otpInputRefs.current[focusIdx]?.focus();
      const joined = next.join("");
      if (joined.length === OTP_LENGTH) {
        void verifyCode(joined);
      }
      return;
    }

    next[startIndex] = clean;
    setOtpDigits(next);
    if (startIndex < OTP_LENGTH - 1) {
      otpInputRefs.current[startIndex + 1]?.focus();
    }
    const joined = next.join("");
    if (joined.length === OTP_LENGTH) {
      void verifyCode(joined);
    }
  }

  function handleOtpKeyDown(
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) {
    if (e.key === "Backspace") {
      if (otpDigits[index]) {
        const next = [...otpDigits];
        next[index] = "";
        setOtpDigits(next);
      } else if (index > 0) {
        const next = [...otpDigits];
        next[index - 1] = "";
        setOtpDigits(next);
        otpInputRefs.current[index - 1]?.focus();
      }
      e.preventDefault();
    } else if (e.key === "ArrowLeft" && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      otpInputRefs.current[index + 1]?.focus();
    }
  }

  function editMobileNumber() {
    setStep("phone");
    setOtpDigits(Array(OTP_LENGTH).fill(""));
    setDemoHint(null);
    setResendIn(0);
    submittingRef.current = false;
  }

  return (
    <div className="hero-ambient flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div id="firebase-recaptcha-container" />

      {/* Full Brand Logo + Tagline in crisp text */}
      <div className="flex flex-col items-center text-center">
        <BrandLogo size="lg" />
        <p className="mt-1.5 text-xs font-medium tracking-wide text-slate-500">
          Stay Connected. Stay Healthy.
        </p>
      </div>

      <div
        className={`mt-7 w-full ${
          demoMode ? "grid max-w-4xl gap-6 lg:grid-cols-12" : "max-w-md"
        }`}
      >
        <Card
          className={`rounded-3xl shadow-sm ${demoMode ? "lg:col-span-6" : ""}`}
        >
          <CardContent className="flex min-h-[380px] flex-col justify-center p-7 sm:min-h-[410px] sm:p-10">
            <div className="text-center">
              <h1 className="text-2xl font-bold tracking-tight text-slate-950">
                {step === "phone" ? "Welcome back" : "Verify your number"}
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">
                {step === "phone"
                  ? `Sign in to your ${APP_BRAND.name} workspace.`
                  : "Enter the 6-digit code sent to your mobile."}
              </p>
            </div>

            {step === "phone" ? (
              <form onSubmit={handleRequestOtp} className="mt-6 space-y-4">
                <div>
                  <Label htmlFor="login-phone">Mobile Number</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <Input
                      id="login-phone"
                      type="tel"
                      required
                      autoFocus
                      autoComplete="tel"
                      placeholder="+91 98390 01101"
                      className="pl-9"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </div>

                <Button type="submit" disabled={loading} className="w-full">
                  {loading ? "Sending OTP..." : "Continue"}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
                <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-900">
                  <div className="min-w-0">
                    <span className="text-sky-700">Code sent to </span>
                    <strong className="font-mono">{toE164Indian(phone)}</strong>
                    {demoHint && (
                      <span className="ml-1.5 font-semibold text-amber-800">
                        (Demo: {demoHint})
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={editMobileNumber}
                    aria-label="Edit mobile number"
                    title="Edit mobile number"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sky-700 transition hover:bg-sky-100"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div>
                  <Label htmlFor="otp-digit-0" className="text-center">
                    Verification Code
                  </Label>
                  <div className="flex justify-center gap-2 sm:gap-2.5">
                    {otpDigits.map((digit, i) => (
                      <input
                        key={i}
                        id={`otp-digit-${i}`}
                        ref={(el) => {
                          otpInputRefs.current[i] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        autoComplete={i === 0 ? "one-time-code" : "off"}
                        maxLength={6}
                        disabled={loading}
                        value={digit}
                        aria-label={`Digit ${i + 1} of 6`}
                        onChange={(e) => applyDigitString(e.target.value, i)}
                        onKeyDown={(e) => handleOtpKeyDown(i, e)}
                        onPaste={(e) => {
                          const pasted = e.clipboardData.getData("text");
                          if (pasted) {
                            e.preventDefault();
                            applyDigitString(pasted, 0);
                          }
                        }}
                        className="h-12 w-11 rounded-xl border border-slate-300 bg-white text-center text-lg font-bold text-slate-900 shadow-sm transition focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 sm:h-12 sm:w-12"
                      />
                    ))}
                  </div>
                  {!demoMode && otpProvider === "whatsapp" && (
                    <p className="mt-2.5 text-center text-[11px] text-slate-400">
                      Open WhatsApp on your phone to view the code.
                    </p>
                  )}
                </div>

                <Button type="submit" disabled={loading} className="w-full">
                  {loading ? "Verifying..." : "Verify & Sign In"}
                </Button>

                <div className="text-center text-xs text-slate-500">
                  {resendIn > 0 ? (
                    <span>Resend code in {resendIn}s</span>
                  ) : (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleResendOtp}
                      className="font-semibold text-blue-700 hover:underline disabled:opacity-50"
                    >
                      Resend code
                    </button>
                  )}
                </div>
              </form>
            )}

            <p className="mt-6 text-center text-xs text-slate-500">
              New clinic?{" "}
              <Link
                href="/contact#book-demo"
                className="font-semibold text-blue-700 hover:underline"
              >
                Request a demo
              </Link>
            </p>
          </CardContent>
        </Card>

        {demoMode && (
          <Card className="border-amber-200 bg-amber-50/40 lg:col-span-6">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Demo Mobile Numbers
                </h2>
                <DemoBadge />
              </div>
              <p className="mt-1.5 text-xs text-slate-600">
                Local Demo Mode is active. Tap any role to autofill its mobile number, then use OTP{" "}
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
                      setOtpDigits(Array(OTP_LENGTH).fill(""));
                      setDemoHint(null);
                      setResendIn(0);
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
        )}
      </div>
    </div>
  );
}
