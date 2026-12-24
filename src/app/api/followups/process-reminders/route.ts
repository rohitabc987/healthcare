import { NextResponse } from "next/server";
import {
  assertRole,
  handleApiError,
  requireClinicContext,
  requireSession,
} from "@/lib/auth/guards";
import { safeEqualString } from "@/lib/auth/crypto";
import { getServerConfig } from "@/lib/env";
import { flushPilotDb, hydratePilotDb } from "@/lib/repositories";
import { processDueFollowupReminders } from "@/lib/services/operations";

const REMINDER_COLLECTIONS = [
  "clinics",
  "patients",
  "patient_consents",
  "followups",
  "followup_reminders",
  "appointments",
  "conversations",
  "messages",
  "audit_logs",
] as const;

export async function POST(request: Request) {
  try {
    // Allow either authenticated clinic staff OR Vercel Cron secret header
    const authHeader = request.headers.get("authorization") || "";
    const { cronSecret } = getServerConfig();
    const isCronAuthorized =
      authHeader.startsWith("Bearer ") &&
      safeEqualString(authHeader.slice(7).trim(), cronSecret);

    if (isCronAuthorized) {
      await hydratePilotDb([...REMINDER_COLLECTIONS]);
      const result = await processDueFollowupReminders({
        actorUserId: null,
        actorRole: "cron_scheduler",
      });
      await flushPilotDb([...REMINDER_COLLECTIONS]);
      return NextResponse.json(result);
    }

    const session = await requireSession();
    assertRole(session, ["clinic_owner", "doctor", "receptionist", "super_admin"]);
    const clinicId = session.role === "super_admin" ? undefined : requireClinicContext(session);

    await hydratePilotDb([...REMINDER_COLLECTIONS]);
    const result = await processDueFollowupReminders({
      clinicId,
      actorUserId: session.userId,
      actorRole: session.role,
    });
    await flushPilotDb([...REMINDER_COLLECTIONS]);

    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}

/** Vercel Cron triggers scheduled routes via HTTP GET with Bearer CRON_SECRET. */
export const GET = POST;
