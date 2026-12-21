import { NextResponse } from "next/server";
import {
  assertRole,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
import { safeEqualString } from "@/lib/auth/crypto";
import { getServerConfig } from "@/lib/env";
import { processDueFollowupReminders } from "@/lib/services/operations";

export async function POST(request: Request) {
  try {
    // Allow either authenticated clinic staff OR Vercel Cron secret header
    const authHeader = request.headers.get("authorization") || "";
    const { cronSecret } = getServerConfig();
    const isCronAuthorized =
      authHeader.startsWith("Bearer ") &&
      safeEqualString(authHeader.slice(7).trim(), cronSecret);

    if (isCronAuthorized) {
      const result = await processDueFollowupReminders({
        actorUserId: null,
        actorRole: "cron_scheduler",
      });
      return NextResponse.json(result);
    }

    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = session.role === "super_admin" ? undefined : requireClinicContext(session);

    const result = await processDueFollowupReminders({
      clinicId,
      actorUserId: session.userId,
      actorRole: session.role,
    });

    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
