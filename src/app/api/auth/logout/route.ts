import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionFromCookies } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/services/audit";

export async function POST() {
  const session = await getSessionFromCookies();
  if (session) {
    recordAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      clinicId: session.clinicId,
      action: "auth.logout",
      entityType: "user",
      entityId: session.userId,
    });
  }
  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  return response;
}
