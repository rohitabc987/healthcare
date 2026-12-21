import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/auth/session";
import { getServerConfig } from "@/lib/env";

export async function GET() {
  const session = await getSessionFromCookies();
  const cfg = getServerConfig();
  return NextResponse.json({
    authenticated: Boolean(session),
    user: session
      ? {
          id: session.userId,
          email: session.email,
          fullName: session.fullName,
          role: session.role,
          clinicId: session.clinicId,
          clinicName: session.clinicName,
          clinicCode: session.clinicCode,
          isDemo: session.isDemo,
        }
      : null,
    appMode: cfg.appMode,
    whatsappMode: cfg.whatsappMode,
  });
}
