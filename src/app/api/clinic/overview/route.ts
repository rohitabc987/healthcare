import { NextResponse } from "next/server";
import {
  assertRole,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
import { loadClinicOverview } from "@/lib/cache/clinic-overview-loader";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = requireClinicContext(session);

    const url = new URL(request.url);
    const rangeDays = Number(url.searchParams.get("days") || "30");
    const safeDays = [7, 14, 30, 90].includes(rangeDays) ? rangeDays : 30;
    const rawLimit = Number(url.searchParams.get("scheduleLimit") || "10");
    const scheduleLimit = Math.min(
      Math.max(Number.isFinite(rawLimit) ? Math.floor(rawLimit) : 10, 10),
      100
    );

    const payload = await loadClinicOverview(clinicId, scheduleLimit, safeDays);
    if (!payload) {
      return NextResponse.json({ error: "Clinic not found." }, { status: 404 });
    }
    return NextResponse.json(payload);
  } catch (err) {
    return handleApiError(err);
  }
}
