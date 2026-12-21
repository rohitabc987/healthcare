import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({
    ok: true,
    message:
      "Password reset is not required. All users sign in with Mobile Number + OTP via Firebase Phone Authentication.",
  });
}
