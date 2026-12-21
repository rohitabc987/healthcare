import { NextResponse } from "next/server";

/**
 * Password-based login has been replaced by Mobile Number + OTP authentication
 * (Firebase Phone Auth in production, Demo OTP in local Demo Mode).
 */
export async function POST() {
  return NextResponse.json(
    {
      error:
        "All sign-ins now use Mobile Number + OTP. Call POST /api/auth/otp/request and POST /api/auth/otp/verify.",
    },
    { status: 410 }
  );
}
