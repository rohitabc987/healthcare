import { NextResponse } from "next/server";
import { z } from "zod";
import { createDemoOtpChallenge } from "@/lib/auth/otp";
import { issueWhatsAppOtp } from "@/lib/auth/whatsapp-otp";
import { getServerConfig } from "@/lib/env";
import {
  firestoreFindUserByPhone,
  getStore,
  hydratePilotDb,
} from "@/lib/repositories";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { normalizePhone } from "@/lib/utils";

const schema = z.object({
  phone: z.string().min(10).max(20),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`otp-req:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many OTP requests. Please wait a minute before trying again." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a valid 10-digit Indian mobile number (with or without +91)." },
      { status: 400 }
    );
  }

  const phone = normalizePhone(parsed.data.phone);
  if (phone.length < 10) {
    return NextResponse.json(
      { error: "Mobile number must include at least 10 digits." },
      { status: 400 }
    );
  }

  const cfg = getServerConfig();

  // Only Firebase Phone Auth delegates SMS sending to the client SDK
  if (cfg.otpProvider === "firebase" && cfg.appMode === "production") {
    return NextResponse.json({
      mode: "production",
      provider: "firebase_phone_auth",
      phone,
      message: "Proceed with Firebase Phone Authentication SMS OTP verification.",
    });
  }

  // Verify user exists & is active BEFORE sending any paid WhatsApp OTP message
  let isActive = true;
  if (cfg.appMode === "production") {
    await hydratePilotDb(["users"]);
    const fsUser = (await firestoreFindUserByPhone(phone)) as
      | { is_active?: boolean }
      | null;
    if (!fsUser) {
      return NextResponse.json(
        {
          error:
            "No account is registered with this mobile number. Please ask your admin to onboard your clinic.",
        },
        { status: 404 }
      );
    }
    isActive = fsUser.is_active !== false;
  } else {
    const db = getStore();
    const user = db.users.find((u) => u.phone && normalizePhone(u.phone) === phone);
    if (!user) {
      return NextResponse.json(
        {
          error:
            "No account is registered with this mobile number. Use a demo mobile number below or ask your admin to onboard you.",
        },
        { status: 404 }
      );
    }
    isActive = user.is_active;
  }

  if (!isActive) {
    return NextResponse.json(
      { error: "This account has been deactivated. Contact your clinic owner." },
      { status: 403 }
    );
  }

  if (cfg.otpProvider === "whatsapp") {
    const waOtp = await issueWhatsAppOtp(phone);
    if (!waOtp.sent) {
      return NextResponse.json(
        { error: waOtp.error || "Failed to send WhatsApp OTP. Please try again." },
        { status: 502 }
      );
    }
    return NextResponse.json({
      mode: waOtp.mode === "mock" ? "demo" : "production",
      provider: "whatsapp_otp",
      phone: waOtp.phone,
      expiresInSeconds: waOtp.expiresInSeconds,
      demoOtpHint: waOtp.demoOtpHint,
      message:
        waOtp.mode === "mock"
          ? "MOCK WHATSAPP OTP: Use code 123456 to sign in."
          : "A 6-digit login code has been sent to your WhatsApp.",
    });
  }

  const challenge = createDemoOtpChallenge(phone);
  return NextResponse.json({
    mode: "demo",
    provider: "demo_otp",
    phone: challenge.phone,
    expiresInSeconds: challenge.expiresInSeconds,
    demoOtpHint: challenge.demoOtpHint,
    message: "DEMO MODE: Use OTP 123456 to sign in.",
  });
}
