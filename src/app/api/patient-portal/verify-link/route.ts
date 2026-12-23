import { NextResponse } from "next/server";
import { hydratePilotDb } from "@/lib/repositories";
import { verifyPatientPortalToken } from "@/lib/services/portal-token";

/**
 * GET /api/patient-portal/verify-link?token=...
 * Checks if an opaque WhatsApp portal token is valid & unexpired.
 * Never returns personal or medical records without authenticated login.
 */
export async function GET(request: Request) {
  await hydratePilotDb(["patient_portal_tokens"]);
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  const res = verifyPatientPortalToken(token);
  if (!res.valid) {
    return NextResponse.json({ valid: false, error: res.reason }, { status: 401 });
  }
  return NextResponse.json({
    valid: true,
    requiresAuth: true,
    message: "Link verified. Please sign in with your registered mobile number OTP to view your records.",
  });
}
