import { NextResponse } from "next/server";
import { z } from "zod";
import { createDemoOtpChallenge } from "@/lib/auth/otp";
import { getServerConfig } from "@/lib/env";
import { getStore } from "@/lib/repositories";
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
  if (cfg.appMode === "production") {
    return NextResponse.json({
      mode: "production",
      provider: "firebase_phone_auth",
      phone,
      message: "Proceed with Firebase Phone Authentication SMS OTP verification.",
    });
  }

  const db = getStore();
  const user = db.users.find((u) => u.phone && normalizePhone(u.phone) === phone);
  if (!user) {
    return NextResponse.json(
      {
        error:
          "No account is registered with this mobile number. Use a demo mobile number below or register your clinic first.",
      },
      { status: 404 }
    );
  }

  if (!user.is_active) {
    return NextResponse.json(
      { error: "This account has been deactivated. Contact your clinic owner." },
      { status: 403 }
    );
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
