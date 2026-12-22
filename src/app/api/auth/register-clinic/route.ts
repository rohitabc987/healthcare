import { NextResponse } from "next/server";
import { PILOT_FEATURES } from "@/lib/constants";

/**
 * Self-serve public clinic signup is disabled for the pilot launch.
 * Clinics submit an enquiry via POST /api/contact and are onboarded by the
 * Super Admin from /admin (POST /api/admin/clinics).
 */
export async function POST() {
  if (!PILOT_FEATURES.selfServeClinicSignup) {
    return NextResponse.json(
      {
        error:
          "Clinic accounts are created exclusively by our onboarding team. Please submit a demo enquiry at /contact.",
      },
      { status: 403 }
    );
  }
  return NextResponse.json({ error: "Not enabled." }, { status: 403 });
}
